import { NextResponse, type NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/auth";
import { issueVideoUpload } from "@/lib/direct-upload";
import { VIDEO_MAX_BYTES } from "@/lib/upload-limits";
import { UploadError } from "@/lib/uploads";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/uploads/video
 * Body: { contentType, size }
 *
 * The dashboard's half of `src/lib/direct-upload.ts`: a presigned PUT for a
 * guest's personal video, so it reaches storage without passing through a
 * server action Vercel would cut off at 4.5MB. The form then submits only the
 * key and token, and `updateGuest` verifies them.
 *
 * Under /api, so outside the middleware that guards /admin — it checks the
 * session itself.
 */
export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: "Sign in to the dashboard first." }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => null)) as {
      contentType?: unknown;
      size?: unknown;
    } | null;

    const issued = await issueVideoUpload(
      { kind: "admin" },
      String(body?.contentType ?? ""),
      Number(body?.size),
      VIDEO_MAX_BYTES
    );
    return NextResponse.json({ ok: true, ...issued });
  } catch (error) {
    if (error instanceof UploadError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Admin video presign error:", error);
    return NextResponse.json({ error: "Could not prepare the upload." }, { status: 500 });
  }
}
