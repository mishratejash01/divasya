// Upcoming transits, stations and Graha Yuti from today (IST).
// GET /api/transits?days=90|180|365 (default 180). Public and the same for
// everyone, so it is cached at the edge; the personal reading is done on the
// client from the user's rashi.
import { findTransits } from "@/lib/transits/index";
import { inZone } from "@/lib/astro/time";

export const runtime = "nodejs";
export const maxDuration = 30;

const ALLOWED = [90, 180, 365];

export async function GET(req: Request) {
  const asked = Number(new URL(req.url).searchParams.get("days") ?? 180);
  const days = ALLOWED.includes(asked) ? asked : 180;
  // Start at today's IST midnight so every request on a day gets the same answer.
  const from = inZone(new Date(), "Asia/Kolkata").startOf("day").toUTC().toJSDate();
  const to = new Date(from.getTime() + days * 86400000);
  try {
    const w = await findTransits(from, to);
    return Response.json(
      { days, ...w },
      { headers: { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=3600" } },
    );
  } catch (e) {
    console.error("[transits]", (e as Error)?.message);
    return Response.json({ error: "Could not compute the transits." }, { status: 500 });
  }
}
