// ============================================================================
//  Rashifal for every rashi and period: GET ?rashi=&period=&lang=
//  Written once per (period, key, rashi, lang) by Gemini, grounded in the real
//  sky for that period (Swiss Ephemeris), cached in public.horoscope_periods
//  and read by everyone. The key always comes from the server's clock: a
//  caller cannot ask for other dates and fill the table.
// ============================================================================
import { supabaseAdmin } from "@/lib/supabase";
import { computePositions } from "@/lib/astro/engine";
import { generateText, aiLanguageRule } from "@/lib/ai";
import type { AppLang } from "@/lib/i18n/langs";
import {
  RASHIS, GRAHA_ORDER, parseRashi, isPeriod, parseLang, periodWindow, cacheSeconds,
  skyEvents, describeSky, rangeLabel, type Period, type PeriodWindow, type Snapshot,
} from "@/lib/rashifal";
import { aiTextOk, cleanAiText } from "@/lib/explain";
import type { GrahaId } from "@/lib/astro/types";

export const runtime = "nodejs";
export const maxDuration = 60;

// Sampling step. Fine enough that the Moon's daily sign change gets its hour
// and a year's slow ingresses their day; a whole year costs well under 0.5 s.
const STEP_HOURS: Record<Period, number> = { daily: 1, weekly: 2, monthly: 6, yearly: 12 };
// What each period leaves out: the Moon changes sign every two or three days,
// and over a year the Sun, Mercury and Venus change too often to say anything.
const SKIP: Record<Period, GrahaId[]> = {
  daily: [], weekly: [], monthly: ["moon"], yearly: ["moon", "sun", "mercury", "venus"],
};

const SHAPE: Record<Period, { brief: string; minWords: number; tokens: number }> = {
  daily: {
    brief: "60 to 80 words in one paragraph. Give the day's tone from where the Moon is, one gentle focus (work, relationships or health) and one small practical suggestion.",
    minWords: 45, tokens: 1200,
  },
  weekly: {
    brief: "110 to 130 words (never more than 130) in one or two paragraphs. Pick the two or three most important movements of the week and the days they happen where it helps, with one gentle focus and one practical suggestion.",
    minWords: 80, tokens: 1800,
  },
  monthly: {
    brief: "150 to 180 words in two or three short paragraphs. Cover the month's main movements and when they happen, what they touch (work, home, relationships, health), and one or two practical suggestions. Call the month by its calendar name, never by a lunar or solar month name.",
    minWords: 110, tokens: 2400,
  },
  yearly: {
    brief: "220 to 250 words in four short paragraphs, on career, relationships, health and spiritual practice, in that order. Start each paragraph with its topic as a bold lead in double asterisks followed by a colon, for example **Career:**, with the topic word written in the reply's language. Ground each paragraph in the slow grahas (Jupiter, Saturn, Rahu, Ketu, Mars) and the months they move.",
    minWords: 160, tokens: 3600,
  },
};

const SYSTEM = (lang: AppLang) => `You write the Divasya rashifal: Vedic horoscopes for Indian families, read on a phone.
Voice: grounded, warm and reassuring. Orientation, never fear.
Base what you say on the sky facts you are given. You may name a graha and the house it moves through, saying in a few plain words what that house is about.
Never predict death, illness, accidents, disasters or loss. Never promise money, gains, cures or results. No medical, legal or financial advice.
No emoji, no lists, no headings, no title, no greeting. Plain prose. Complete every sentence.
${aiLanguageRule(lang)}`;

async function snapshotAt(at: Date): Promise<Snapshot> {
  const r = await computePositions(at);
  const grahas = {} as Snapshot["grahas"];
  for (const g of GRAHA_ORDER) {
    const p = r.positions[g];
    grahas[g] = { sign: p.signIndex, retro: p.retrograde, nakshatra: p.nakshatraIndex };
  }
  return { at, grahas };
}

/** The period's sky as facts: positions at the start and every change inside it. */
async function skyFacts(rashi: number, w: PeriodWindow): Promise<string> {
  const step = STEP_HOURS[w.period] * 3600000;
  const last = w.end.getTime() - 60000; // the period's final minute, not the next period's first
  const samples: Snapshot[] = [];
  for (let t = w.start.getTime(); t < last; t += step) samples.push(await snapshotAt(new Date(t)));
  samples.push(await snapshotAt(new Date(last)));
  return describeSky({ rashi, window: w, start: samples[0], events: skyEvents(samples, { skip: SKIP[w.period] }) });
}

async function write(rashi: number, w: PeriodWindow, lang: AppLang): Promise<string | null> {
  const r = RASHIS[rashi];
  const shape = SHAPE[w.period];
  const facts = await skyFacts(rashi, w);
  const label = rangeLabel(w.period, w.from, w.to, "en-IN");
  const prompt = `Write the ${w.period} rashifal for ${r.sa} (${r.en}) for ${label}.
${shape.brief}

Sky facts (sidereal, Lahiri, Indian time):
${facts}`;
  // Indic scripts have fewer, longer words; the floor only catches a stub
  const minWords = lang === "en" ? shape.minWords : Math.round(shape.minWords * 0.45);
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await generateText({
      system: SYSTEM(lang), prompt, maxOutputTokens: shape.tokens, temperature: 0.75, timeoutMs: 25000,
    });
    if (!raw) return null; // AI unavailable: no point asking again
    const text = cleanAiText(raw);
    if (aiTextOk(text, lang, minWords)) return text;
  }
  return null;
}

type Row = { period: Period; period_key: string; rashi: string; lang: AppLang };

async function readRow(row: Row): Promise<string | null> {
  try {
    const { data } = await supabaseAdmin()
      .from("horoscope_periods").select("content")
      .eq("period", row.period).eq("period_key", row.period_key).eq("rashi", row.rashi).eq("lang", row.lang)
      .maybeSingle();
    return (data?.content as string | undefined) ?? null;
  } catch {
    return null;
  }
}

// Concurrent first requests in this process share one generation.
const inflight = new Map<string, Promise<string | null>>();

async function produce(row: Row, rashi: number, w: PeriodWindow): Promise<string | null> {
  const text = await write(rashi, w, row.lang);
  if (!text) return null;
  try {
    await supabaseAdmin()
      .from("horoscope_periods")
      .upsert({ ...row, content: text }, { onConflict: "period,period_key,rashi,lang", ignoreDuplicates: true });
  } catch { /* still serve what was written */ }
  // Another server may have stored its text first: everyone gets that one.
  return (await readRow(row)) ?? text;
}

const fail = (error: string, status: number) =>
  Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request) {
  const u = new URL(req.url);
  const rashi = parseRashi(u.searchParams.get("rashi"));
  if (rashi === null) return fail("rashi must be 0 to 11 or a rashi name", 400);
  const period = u.searchParams.get("period") ?? "daily";
  if (!isPeriod(period)) return fail("period must be daily, weekly, monthly or yearly", 400);
  const lang = parseLang(u.searchParams.get("lang"));
  if (!lang) return fail("unsupported lang", 400);

  const now = new Date();
  const w = periodWindow(period, now);
  const row: Row = { period, period_key: w.key, rashi: RASHIS[rashi].sa, lang };

  let content = await readRow(row);
  if (!content) {
    const k = `${row.period}|${row.period_key}|${row.rashi}|${row.lang}`;
    let job = inflight.get(k);
    if (!job) {
      job = produce(row, rashi, w).finally(() => inflight.delete(k));
      inflight.set(k, job);
    }
    content = await job;
  }
  if (!content) return fail("generation unavailable", 503);

  const s = cacheSeconds(period, now);
  return Response.json(
    { rashi: row.rashi, period, key: w.key, lang, content, range: { from: w.from, to: w.to } },
    { headers: { "Cache-Control": `public, max-age=${Math.min(300, s)}, s-maxage=${s}` } }
  );
}
