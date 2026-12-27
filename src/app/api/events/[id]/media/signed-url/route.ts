import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { DEMO_REFUSAL, isDemoEvent } from "@/lib/demo";
import { issueVideoUpload } from "@/lib/direct-upload";
import { GUEST_MEDIA_MAX_BYTES } from "@/lib/upload-limits";
import { UploadError } from "@/lib/uploads";

export const dynamic = "force-dynamic";

/**
 * POST /api/events/[id]/media/signed-url
 * Body: { contentType, size }
 *
 * Issues a presigned PUT so a guest's video goes straight to storage rather
 * than through a function capped at 4.5MB. With local storage it answers
 * `direct-multipart`, and the client posts the file to /media as before.
 * See `src/lib/direct-upload.ts`.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: eventId } = await params;

  try {
    const event = await db.event.findUnique({ where: { id: eventId }, select: { id: true } });
    if (!event) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    if (await isDemoEvent(eventId)) {
      return NextResponse.json(DEMO_REFUSAL, { status: 403 });
    }

    const body = (await request.json().catch(() => null)) as {
      contentType?: unknown;
      size?: unknown;
    } | null;

    const issued = await issueVideoUpload(
      { kind: "event", eventId },
      String(body?.contentType ?? ""),
      Number(body?.size),
      GUEST_MEDIA_MAX_BYTES
    );

    return NextResponse.json({ ok: true, ...issued });
  } catch (error) {
    if (error instanceof UploadError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Signed URL endpoint error:", error);
    return NextResponse.json({ error: "Could not prepare the upload." }, { status: 500 });
  }
}
