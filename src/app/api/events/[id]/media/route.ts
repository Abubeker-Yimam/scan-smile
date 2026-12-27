import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { DEMO_REFUSAL, isDemoEvent } from "@/lib/demo";
import { PUBLIC_MEDIA_SELECT } from "@/lib/media";
import { saveGuestMedia, UploadError } from "@/lib/uploads";
import { confirmVideoUpload } from "@/lib/direct-upload";
import {
  GUEST_MEDIA_MAX_BYTES,
  GUEST_MEDIA_MAX_VIDEO_DURATION_SECONDS,
} from "@/lib/upload-limits";

export const dynamic = "force-dynamic";

/**
 * GET /api/events/[id]/media
 * Fetches all media captured by guests for a given event.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: eventId } = await params;
  const { searchParams } = new URL(request.url);
  const guestId = searchParams.get("guestId");

  try {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: { id: true, title: true },
    });

    if (!event) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    const media = await db.eventMedia.findMany({
      where: {
        eventId,
        ...(guestId ? { guestId } : {}),
      },
      select: PUBLIC_MEDIA_SELECT,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ ok: true, media });
  } catch (error) {
    console.error("Failed to load event media:", error);
    return NextResponse.json(
      { error: "Could not retrieve media for this event." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/events/[id]/media
 *
 * Records one photo or clip a guest captured. Two shapes:
 *
 *   multipart/form-data  { file, guestId?, caption?, duration? }
 *     The file travels through the app. Used for photos (re-encoded here) and
 *     for videos when storage is local disk.
 *
 *   application/json     { key, token, guestId?, caption?, duration? }
 *     A video already PUT straight to storage with a URL from ./signed-url.
 *     Only the key is sent; it is verified in storage before being recorded.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: eventId } = await params;

  try {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: { id: true },
    });

    if (!event) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    if (await isDemoEvent(eventId)) {
      return NextResponse.json(DEMO_REFUSAL, { status: 403 });
    }

    const isJson = (request.headers.get("content-type") ?? "").includes("application/json");
    const fields: Record<string, unknown> = isJson
      ? ((await request.json().catch(() => null)) ?? {})
      : Object.fromEntries((await request.formData()).entries());

    const text = (value: unknown) => (typeof value === "string" ? value.trim() : "") || null;
    const guestIdOrCode = text(fields.guestId);
    const caption = text(fields.caption);
    const parsed = fields.duration != null ? parseFloat(String(fields.duration)) : null;
    const duration = parsed !== null && Number.isFinite(parsed) && parsed > 0 ? parsed : null;

    if (duration !== null && duration > GUEST_MEDIA_MAX_VIDEO_DURATION_SECONDS + 2) {
      return NextResponse.json(
        {
          error: `Video length exceeds maximum allowed duration (${GUEST_MEDIA_MAX_VIDEO_DURATION_SECONDS} seconds).`,
        },
        { status: 400 }
      );
    }

    // Resolve guest if code or ID passed
    let resolvedGuestId: string | null = null;
    if (guestIdOrCode) {
      const guest = await db.guest.findFirst({
        where: {
          eventId,
          OR: [{ id: guestIdOrCode }, { code: guestIdOrCode.toUpperCase() }],
        },
        select: { id: true },
      });
      if (guest) {
        resolvedGuestId = guest.id;
      }
    }

    const saved = isJson
      ? {
          mediaType: "video" as const,
          ...(await confirmVideoUpload(
            { kind: "event", eventId },
            String(fields.key ?? ""),
            String(fields.token ?? ""),
            GUEST_MEDIA_MAX_BYTES
          )),
        }
      : await saveGuestMedia((fields.file as FormDataEntryValue | undefined) ?? null);

    const record = await db.eventMedia.create({
      data: {
        eventId,
        guestId: resolvedGuestId,
        mediaType: saved.mediaType,
        url: saved.url,
        caption: caption ? caption.slice(0, 500) : null,
        mimeType: saved.mimeType,
        fileSize: saved.fileSize,
        duration,
      },
      select: PUBLIC_MEDIA_SELECT,
    });

    return NextResponse.json({ ok: true, media: record }, { status: 201 });
  } catch (error) {
    if (error instanceof UploadError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    // Logged in full, but never echoed: a raw error can carry a bucket name,
    // an endpoint or a database message that a guest has no use for.
    console.error("Media upload error:", error);
    return NextResponse.json(
      { error: "Upload failed due to a server error. Please try again." },
      { status: 500 }
    );
  }
}
