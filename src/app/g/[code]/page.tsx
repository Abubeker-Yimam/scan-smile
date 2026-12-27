import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DEMO_CODE } from "@/lib/codes";
import { db } from "@/lib/db";
import { eventTheme, threadVars } from "@/lib/events";
import { PUBLIC_MEDIA_SELECT, formatEventDate, resolveVideo } from "@/lib/media";
import { GuestPhotoGallery } from "@/components/guest/guest-photo-gallery";
import { GuestVideoSection } from "@/components/guest/guest-video-section";
import { GuestMediaSection } from "./guest-media-section";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ code: string }> };

/**
 * Next calls generateMetadata and the page itself for one request, and both
 * need the same guest. Wrapped in cache(), the second call reads the first
 * one's result instead of asking Postgres again: one round trip per scan
 * rather than two, and half as many chances for a shaky link to spoil it.
 */
const loadGuest = cache(async (code: string) => {
  return db.guest.findUnique({
    where: { code: code.toUpperCase() },
    include: { event: true },
  });
});

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { code } = await params;
  // A title is not worth failing a request over. Letting this throw meant an
  // unreachable database surfaced here, in metadata, rather than in the page
  // that can say something useful about it.
  //
  // Note this does not save the round trip: cache() below shares a *fulfilled*
  // result, but a rejected one is not kept, so the page tries again. That is
  // the right behaviour — it is also why the connect timeout has to stay
  // modest, since an unreachable database is paid for twice.
  const guest = await loadGuest(code).catch(() => null);
  if (!guest) return { title: "Scan & Smile" };
  return {
    title: `Welcome, ${guest.name} — ${guest.event.title}`,
    description: `A personal note from ${guest.event.hostNames}.`,
  };
}

export default async function GuestPage({ params }: Params) {
  const { code } = await params;
  const guest = await loadGuest(code);
  if (!guest) notFound();

  // Counting the scan is bookkeeping for the host. The guest is standing at a
  // table with their phone out, and their message matters more than the tally —
  // so a counter that fails to write is logged and stepped over, never a reason
  // to show an error page to someone who scanned a card correctly.
  //
  // The homepage sample is scanned by every curious visitor, so it is not
  // counted at all — those numbers would only be noise.
  const isDemo = guest.code === DEMO_CODE;
  if (!isDemo) {
    const now = new Date();
    try {
      await db.guest.update({
        where: { id: guest.id },
        data: {
          scanCount: { increment: 1 },
          lastScannedAt: now,
          ...(guest.firstScannedAt ? {} : { firstScannedAt: now }),
        },
      });
    } catch (error) {
      console.error(`Could not record the scan for ${guest.code}:`, error);
    }
  }

  const { event } = guest;
  const kind = eventTheme(event);
  const message = guest.message?.trim() || event.defaultMessage?.trim() || null;
  const rawVideoUrls: string[] = (
    guest.videoUrls && guest.videoUrls.length > 0
      ? guest.videoUrls
      : guest.videoUrl
        ? [guest.videoUrl]
        : event.defaultVideoUrl
          ? [event.defaultVideoUrl]
          : []
  )
    .map((v) => v.trim())
    .filter(Boolean);
  const videos = rawVideoUrls.map(resolveVideo);

  const photos: string[] = (
    guest.photoUrls && guest.photoUrls.length > 0
      ? guest.photoUrls
      : guest.photoUrl
        ? [guest.photoUrl]
        : event.coverImageUrl
          ? [event.coverImageUrl]
          : []
  )
    .map((p) => p.trim())
    .filter(Boolean);

  const date = formatEventDate(event.eventDate);
  const table = guest.tableName?.trim() || null;

  const initialMediaRaw = await db.eventMedia
    .findMany({
      where: { eventId: guest.eventId },
      select: PUBLIC_MEDIA_SELECT,
      orderBy: { createdAt: "desc" },
      take: 12,
    })
    .catch(() => []);

  const initialMedia = initialMediaRaw.map((m) => ({
    ...m,
    mediaType: m.mediaType === "video" ? ("video" as const) : ("photo" as const),
    createdAt: m.createdAt.toISOString(),
  }));

  return (
    <main
      style={threadVars(event)}
      className="min-h-dvh bg-ink px-4 py-6 sm:px-6 sm:py-12"
    >
      <div
        className="mx-auto w-full max-w-[38rem] overflow-hidden bg-cotton"
        style={{ boxShadow: "0 30px 80px -20px rgb(0 0 0 / 0.75)" }}
      >
        {/* Woven selvedge — the top end of the cloth. */}
        <div className="tibeb u-band h-4" aria-hidden="true" />

        <div className="px-6 pt-9 pb-10 sm:px-12 sm:pt-14 sm:pb-14">
          <p
            className="u-rise font-mono text-[0.68rem] tracking-[0.22em] text-ash uppercase"
            style={{ animationDelay: "0.15s" }}
          >
            {kind.eyebrow}
            <span className="mx-2 text-cotton-3">/</span>
            {event.hostNames}
            {date && (
              <>
                <span className="mx-2 text-cotton-3">/</span>
                {date}
              </>
            )}
          </p>

          <p
            className="u-rise mt-9 font-body text-lg text-ash sm:text-xl"
            style={{ animationDelay: "0.25s" }}
          >
            Welcome,
          </p>

          {guest.honorific && (
            <p
              className="u-rise mt-2 font-display text-xl text-gold italic sm:text-2xl"
              style={{ animationDelay: "0.3s" }}
            >
              {guest.honorific}
            </p>
          )}

          <h1
            className="u-rise mt-1 font-display font-black text-coffee"
            style={{
              animationDelay: "0.35s",
              fontSize: "clamp(2.75rem, 11.5vw, 4.5rem)",
              lineHeight: "0.94",
              letterSpacing: "-0.035em",
            }}
          >
            {guest.name}
          </h1>

          {photos.length > 0 && (
            <GuestPhotoGallery
              photos={photos}
              guestName={guest.name}
              hostNames={event.hostNames}
            />
          )}

          {message && (
            <>
              <div className="tibeb-rule u-rise mt-10" style={{ animationDelay: "0.55s" }} aria-hidden="true" />
              <blockquote
                className="u-rise mt-8"
                style={{ animationDelay: "0.6s" }}
              >
                <p
                  className="font-display text-coffee italic"
                  style={{
                    fontSize: "clamp(1.25rem, 4.4vw, 1.6rem)",
                    lineHeight: "1.5",
                    letterSpacing: "-0.01em",
                  }}
                >
                  {message}
                </p>
                <footer className="mt-6 font-mono text-[0.7rem] tracking-[0.2em] text-ash uppercase">
                  — {event.hostNames}
                </footer>
              </blockquote>
            </>
          )}

          {videos.length > 0 && (
            <GuestVideoSection
              videos={videos}
              guestName={guest.name}
            />
          )}

          {(table || event.venue) && (
            <>
              <div className="tibeb-rule mt-10" aria-hidden="true" />
              <dl className="mt-7 flex flex-wrap gap-x-12 gap-y-5">
                {table && (
                  <div>
                    <dt className="font-mono text-[0.65rem] tracking-[0.2em] text-ash uppercase">
                      Your table
                    </dt>
                    <dd className="mt-1.5 font-display text-2xl font-semibold text-coffee">
                      {table}
                    </dd>
                  </div>
                )}
                {event.venue && (
                  <div>
                    <dt className="font-mono text-[0.65rem] tracking-[0.2em] text-ash uppercase">
                      Venue
                    </dt>
                    <dd className="mt-1.5 font-display text-2xl font-semibold text-coffee">
                      {event.venue}
                    </dd>
                  </div>
                )}
              </dl>
            </>
          )}

          {isDemo ? (
            <section className="mt-12 border-t border-cotton-3 pt-9">
              <p className="font-mono text-[0.65rem] tracking-[0.2em] text-ash uppercase">
                Celebration Moments
              </p>
              <p className="mt-2 font-body text-sm text-ash">
                This is a sample page. At a real event, guests can share photos and short video
                clips with the hosts from here.
              </p>
            </section>
          ) : (
            <GuestMediaSection
              eventId={event.id}
              guestId={guest.id}
              guestName={guest.name}
              hostNames={event.hostNames}
              initialMedia={initialMedia}
              themeStyle={threadVars(event)}
            />
          )}
        </div>

        <div className="tibeb h-4" aria-hidden="true" />
      </div>

      <p className="mx-auto mt-7 max-w-[38rem] text-center font-mono text-[0.6rem] tracking-[0.28em] text-ash/70 uppercase">
        Scan &amp; Smile
      </p>
    </main>
  );
}
