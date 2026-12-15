// Kundli-based muhurta (premium "muhurta").
// POST { activity, days: 30|60|90, dob, tob, place, lat, lon, tz }
//   dob/tob/place: birth details → janma nakshatra and rashi (Kundli)
//   lat/lon/tz:    where the person is now → the panchang of each day
// The panchang score of each day (findMuhurta) is adjusted with Tara bala and
// Chandra bala from the person's own chart, then the best days are returned.
import { requirePremium } from "@/lib/premium-server";
import { computeKundli } from "@/lib/kundli/index";
import { geocodePlace } from "@/lib/geocode";
import { findMuhurta } from "@/lib/muhurta/index";
import { taraBala, chandraBala, applyPersonal, rankPersonal } from "@/lib/muhurta/personal";
import { computePositions } from "@/lib/astro/engine";
import { getCatalog } from "@/lib/panchang/catalog";
import { inZone } from "@/lib/astro/time";
import { NAKSHATRAS, RASHIS_SA } from "@/lib/astro/constants";

export const runtime = "nodejs";
export const maxDuration = 60;

const ACTIVITIES = ["marriage", "griha_pravesh", "vehicle", "business", "mundan", "naamkaran"];
const RANGES = [30, 60, 90];
const DAY = 86400000;
const DELHI = { lat: 28.6139, lon: 77.209, tz: "Asia/Kolkata" };

const validTz = (tz: string) => {
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; }
};
const bad = (error: string) => Response.json({ error }, { status: 400 });

export async function POST(req: Request) {
  const g = await requirePremium(req, "muhurta");
  if (!g.ok) return g.response;

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return bad("body must be JSON"); }
  const activity = String(b.activity ?? "");
  const days = Number(b.days ?? 30);
  const dob = String(b.dob ?? "");
  const tob = b.tob ? String(b.tob) : null;
  const place = b.place ? String(b.place).slice(0, 200) : "";
  const lat = Number(b.lat), lon = Number(b.lon);
  const tz = String(b.tz ?? "Asia/Kolkata");
  if (!ACTIVITIES.includes(activity)) return bad(`activity must be one of ${ACTIVITIES.join(", ")}`);
  if (!RANGES.includes(days)) return bad("days must be 30, 60 or 90");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || Number.isNaN(Date.parse(dob))) return bad("dob required (YYYY-MM-DD)");
  if (tob && !/^\d{1,2}:\d{2}$/.test(tob)) return bad("tob must be HH:MM");
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return bad("lat and lon required");
  if (!validTz(tz)) return bad("tz must be an IANA time zone");

  const started = Date.now();
  try {
    // Janma nakshatra and rashi need the birth instant, so the birthplace's
    // time zone matters; without a found place, assume India.
    const geo = place ? await geocodePlace(place).catch(() => null) : null;
    const birth = geo ?? DELHI;
    const k = await computeKundli({ dob, tob, lat: birth.lat, lon: birth.lon, tz: birth.tz });
    const janmaNak = k.moonNakshatra, janmaRashi = k.moonSign;

    // Days start at local midnight where the person is now; the engine
    // scores each day at local noon (from + 12 h) and includes `to`.
    const from = inZone(new Date(), tz).startOf("day").toUTC().toJSDate();
    const to = new Date(from.getTime() + (days - 1) * DAY);

    const [scored, cat] = await Promise.all([findMuhurta(activity, from, to, lat, lon, tz), getCatalog()]);

    // The day's Moon sign at the same instant the engine scored, joined on
    // the engine's own date key.
    const moonOn = new Map<string, { rashi: number; local: Date }>();
    for (let t = from.getTime(); t <= to.getTime(); t += DAY) {
      const noon = new Date(t + 12 * 3600000);
      const p = await computePositions(noon);
      moonOn.set(noon.toISOString().slice(0, 10), { rashi: p.positions.moon.signIndex, local: noon });
    }

    const personal = rankPersonal(scored.flatMap((d) => {
      const m = moonOn.get(d.date);
      return m ? [applyPersonal(d, taraBala(janmaNak, d.nakshatra), chandraBala(janmaRashi, m.rashi))] : [];
    }));

    const tithiName = (n: number) => {
      const t = cat.tithi[n - 1];
      if (!t) return "";
      if (n === 15 || n === 30) return t.name;
      return `${t.paksha === "shukla" ? "Shukla" : "Krishna"} ${t.name}`;
    };

    const results = personal
      .filter((d) => d.rating === "excellent" || d.rating === "good")
      .slice(0, 10)
      .map((d) => {
        const z = inZone(moonOn.get(d.date)!.local, tz);
        return {
          date: z.toFormat("yyyy-MM-dd"),
          weekday: z.weekday % 7, // 0 = Sunday
          score: d.score,
          rating: d.rating,
          tithi: { number: d.tithi, name: tithiName(d.tithi) },
          nakshatra: { index: d.nakshatra, name: cat.nakshatra[d.nakshatra]?.name ?? NAKSHATRAS[d.nakshatra] },
          yoga: cat.yoga[d.yoga]?.name ?? "",
          reasons: d.reasons,
          tara: d.tara,
          chandra: d.chandra,
        };
      });

    return Response.json({
      activity, days,
      location: { lat, lon, tz },
      janma: {
        nakshatra: NAKSHATRAS[janmaNak], nakshatraIndex: janmaNak,
        rashi: RASHIS_SA[janmaRashi], rashiIndex: janmaRashi,
        approximate: !tob, birthPlaceFound: !!geo,
      },
      results,
      avoidCount: personal.filter((d) => d.rating === "avoid").length,
      daysChecked: personal.length,
      ms: Date.now() - started,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("[muhurta]", (e as Error)?.message);
    return Response.json({ error: "Could not find muhurtas right now." }, { status: 500 });
  }
}
