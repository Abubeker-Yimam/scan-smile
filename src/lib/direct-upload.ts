import { createHmac, timingSafeEqual } from "crypto";
import { storage } from "@/lib/storage";
import { UploadError, VIDEO_TYPES, deleteUpload, key as newKey } from "@/lib/uploads";
import { formatBytes } from "@/lib/upload-limits";

/**
 * Video uploads that go straight from the browser to object storage.
 *
 * Vercel refuses any request body over 4.5MB, and a 20-second phone clip is
 * already past that, so a video sent through the app never arrives. Instead
 * the server hands out a presigned PUT, the browser uploads the file directly,
 * and the server is told afterwards which key to record.
 *
 * "Told afterwards" is the part to be careful with: a client could name any
 * key in the bucket, including a file the host uploaded, and a later delete of
 * that row would take the host's file with it. So each key is issued with a
 * token — an HMAC over the key and the scope it was issued for — and only a
 * key presented with its token is accepted.
 *
 * Images never take this route. They are re-encoded on the server, which also
 * strips their location data, and the browser already shrinks them well under
 * the limit before sending.
 */

/** Who a key was issued to: a guest at one event, or the dashboard. */
export type UploadScope = { kind: "event"; eventId: string } | { kind: "admin" };

export type IssuedUpload =
  | {
      strategy: "presigned-put";
      uploadUrl: string;
      headers: Record<string, string>;
      key: string;
      token: string;
    }
  | { strategy: "direct-multipart" };

function scopeLabel(scope: UploadScope): string {
  return scope.kind === "event" ? `event:${scope.eventId}` : "admin";
}

function sign(scope: UploadScope, key: string): string {
  // Present whenever the s3 driver is, which is the only time this is called.
  const secret = process.env.S3_SECRET_ACCESS_KEY ?? "";
  return createHmac("sha256", `scan-and-smile-upload::${secret}`)
    .update(`${scopeLabel(scope)}|${key}`)
    .digest("hex");
}

function tokenMatches(scope: UploadScope, key: string, token: string): boolean {
  const expected = Buffer.from(sign(scope, key), "hex");
  const given = Buffer.from(token, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Normalises "video/webm;codecs=vp9" to "video/webm". */
export function cleanType(type: string | null | undefined): string {
  return (type ?? "").toLowerCase().split(";")[0].trim();
}

/**
 * Issues a one-file upload. With local storage there is nothing to presign, so
 * the caller is told to post the file to the app as before.
 */
export async function issueVideoUpload(
  scope: UploadScope,
  contentType: string,
  size: number,
  maxBytes: number
): Promise<IssuedUpload> {
  const type = cleanType(contentType);
  const extension = VIDEO_TYPES[type];
  if (!extension) {
    throw new UploadError("Videos have to be MP4, MOV or WebM.");
  }
  if (!Number.isFinite(size) || size <= 0) {
    throw new UploadError("That video is empty.");
  }
  if (size > maxBytes) {
    throw new UploadError(
      `That video is ${formatBytes(size)}. Videos have to be under ${formatBytes(maxBytes)}.`
    );
  }

  const driver = storage();
  if (!driver.presignPut) return { strategy: "direct-multipart" };

  const key = newKey(extension);
  const { url, headers } = await driver.presignPut(key, type);
  return { strategy: "presigned-put", uploadUrl: url, headers, key, token: sign(scope, key) };
}

/**
 * Checks an upload the browser says it finished, and returns what to record.
 *
 * The object is looked at in storage, not taken on the client's word: it has
 * to exist, be under the size limit and carry an allowed video type. Anything
 * that fails is removed so it does not sit in the bucket unreferenced.
 */
export async function confirmVideoUpload(
  scope: UploadScope,
  key: string,
  token: string,
  maxBytes: number
): Promise<{ url: string; mimeType: string; fileSize: number }> {
  if (!/^[0-9a-z]+-[0-9a-f]{10}\.[a-z0-9]+$/.test(key) || !/^[0-9a-f]{64}$/.test(token)) {
    throw new UploadError("That upload could not be found. Please try again.");
  }
  if (!tokenMatches(scope, key, token)) {
    throw new UploadError("That upload could not be verified. Please try again.");
  }

  const driver = storage();
  if (!driver.head) {
    throw new UploadError("Direct uploads are not available on this server.");
  }

  const object = await driver.head(key);
  if (!object) {
    throw new UploadError("The video did not finish uploading. Please try again.");
  }

  const url = driver.urlFor(key);
  const type = cleanType(object.contentType);
  if (!VIDEO_TYPES[type] || object.size <= 0 || object.size > maxBytes) {
    await deleteUpload(url);
    throw new UploadError(
      object.size > maxBytes
        ? `That video is ${formatBytes(object.size)}. Videos have to be under ${formatBytes(maxBytes)}.`
        : "Videos have to be MP4, MOV or WebM."
    );
  }

  return { url, mimeType: type, fileSize: object.size };
}
