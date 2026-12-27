import { DEMO_CODE } from "@/lib/codes";
import { db } from "@/lib/db";

/** What a guest upload to the sample event is answered with. */
export const DEMO_REFUSAL = { error: "This is a sample page, so uploads are switched off." };

/**
 * Whether an event is the homepage sample's. Its id is visible to anyone who
 * scans the sample card, so the upload routes ask this rather than trusting
 * the page to hide the button. See DEMO_CODE.
 */
export async function isDemoEvent(eventId: string): Promise<boolean> {
  const demo = await db.guest.findFirst({
    where: { eventId, code: DEMO_CODE },
    select: { id: true },
  });
  return demo !== null;
}
