// ============================================================================
//  DIVASYA · Calendar — one month for a place
//  For each civil day: sun/moon times, the tithi at sunrise and every
//  tithi/nakshatra/yoga/karana touching the panchang day (sunrise → next
//  sunrise; see ./angas for why not computePanchang's segments), masa in both reckonings, samvat, the
//  regional month/day/era, observances (with the observed day and the tithi's
//  own day) and festivals. Days are padded on both sides so an observance
//  whose tithi straddles the month edge still resolves to the right day.
// ============================================================================

import { getEphemeris } from "../astro/engine";
import { dateToJd, jdToDate } from "../astro/riseset";
import type { Luminaries } from "../astro/types";
import { karanaIndexFromSlot, type LumFn } from "../panchang/angas";
import { timeline, type AngaKind, type AngaSeg } from "./angas";
import { computeMasa } from "../panchang/calendar";
import { getCatalog, type PanchangCatalog } from "../panchang/catalog";
import { addDays, daysInMonth, isoDate, localNoon } from "./dates";
import { makeKaalDays } from "./days";
import { lunarRegional, northMonth, purnimantaId, samvatsaraOfShaka, solarRegional, SAMVATSARA } from "./regional";
import { OBSERVANCE_TITHIS, observanceName, resolveObservance, type KaalDay, type Occurrence } from "./rules";
import { solarDay } from "./solar";
import {
  OBSERVANCE_INFO,
  type CalDay, type CalFestival, type CalMonth, type CalObservance, type NamedSpan,
  type ObservanceId, type RegionalDay, type RegionalSystem, type TithiSpan,
} from "./types";

export interface FestivalRow { id: string; name: string; date: string; about: string | null; muhurat: string | null }
export interface CalendarOpts { system?: RegionalSystem; festivals?: FestivalRow[] }

const PAD = 3;
const iso = (d: Date | number) => new Date(d).toISOString();

export function tithiSpan(cat: PanchangCatalog, num: number, start: number | Date, end: number | Date): TithiSpan {
  const t = cat.tithi[num - 1];
  return { num, name: t?.name ?? "", paksha: num <= 15 ? "shukla" : "krishna", start: iso(start), end: iso(end) };
}

/** Masa at an instant, with the purnimanta name corrected for adhika lunations. */
export function masaAt(lum: LumFn, jd: number) {
  const m = computeMasa(lum, jd);
  const pId = purnimantaId(m.amantaId, m.paksha, m.isAdhika);
  return { ...m, pId };
}

export function regionalFor(
  system: RegionalSystem, masa: ReturnType<typeof masaAt>, date: string, lum: LumFn, tz: string,
  kaalDay: (d: string) => KaalDay,
): RegionalDay {
  if (system === "tamil" || system === "malayalam") {
    const s = solarDay(system, lum, date, tz, kaalDay);
    return solarRegional(system, s.sign, s.day, Number(s.day1.slice(0, 4)));
  }
  return lunarRegional(system, {
    amantaId: masa.amantaId, purnimantaId: masa.pId, adhika: masa.isAdhika,
    vikram: masa.vikramSamvat, shaka: masa.shakaSamvat, samvatsaraId: masa.samvatsaraId,
  });
}

/** Observances whose tithi falls near [from, to], each resolved once. */
export function resolveAll(
  occs: Occurrence[], days: KaalDay[], lum: LumFn, cat: PanchangCatalog, ids?: ObservanceId[],
): CalObservance[] {
  const out: CalObservance[] = [];
  const want = (ids ?? (Object.keys(OBSERVANCE_TITHIS) as ObservanceId[]));
  for (const o of occs) {
    for (const id of want) {
      if (!OBSERVANCE_TITHIS[id].includes(o.num)) continue;
      const r = resolveObservance(id, o, days);
      if (!r) continue;
      const observed = days.find((d) => d.date === r.observedOn)!;
      const masa = masaAt(lum, dateToJd(new Date((o.start + o.end) / 2)));
      out.push({
        id,
        name: observanceName(id, observed.weekday, { amantaId: masa.amantaId, adhika: masa.isAdhika }, o.num),
        rule: OBSERVANCE_INFO[id].rule,
        on: "observed",
        observedOn: r.observedOn, tithiDate: r.tithiDate, differs: r.observedOn !== r.tithiDate,
        tithi: tithiSpan(cat, o.num, o.start, o.end),
        ...(r.alt ? { alt: r.alt } : {}),
      });
    }
  }
  return out;
}

export async function month(
  year: number, monthNum: number, lat: number, lon: number, tz: string, opts: CalendarOpts = {},
): Promise<CalMonth> {
  const system = opts.system ?? "north";
  const provider = await getEphemeris();
  const lum: LumFn = (jd: number): Luminaries => provider.luminaries(jd);
  const cat = await getCatalog();
  const kaalDay = makeKaalDays(provider, { lat, lon, tz });

  const first = isoDate(year, monthNum, 1);
  const n = daysInMonth(year, monthNum);
  const padded = Array.from({ length: n + 2 * PAD }, (_, i) => addDays(first, i - PAD));
  const kdays = padded.map(kaalDay);

  // Continuous timelines over the padded span; each day takes the segments
  // overlapping its sunrise → next sunrise.
  const jd = (ms: number) => dateToJd(new Date(ms));
  const span = (kind: AngaKind) => timeline(lum, kind, jd(kdays[0].sunrise), jd(kdays[kdays.length - 1].nextSunrise));
  const tl = { tithi: span("tithi"), nakshatra: span("nakshatra"), yoga: span("yoga"), karana: span("karana") };
  const ms = (j: number) => jdToDate(j).getTime();
  const within = (segs: AngaSeg[], k: KaalDay) =>
    segs.filter((s) => ms(s.endJd) > k.sunrise && ms(s.startJd) < k.nextSunrise);

  const occs: Occurrence[] = tl.tithi.map((s) => ({ num: s.index + 1, start: ms(s.startJd), end: ms(s.endJd) }));
  const observances = resolveAll(occs, kdays, lum, cat);

  const byDate = new Map<string, CalFestival[]>();
  for (const f of opts.festivals ?? []) {
    const list = byDate.get(f.date) ?? [];
    list.push({ id: f.id, name: f.name, about: f.about, muhurat: f.muhurat });
    byDate.set(f.date, list);
  }

  const named = (segs: AngaSeg[], name: (i: number) => string): NamedSpan[] =>
    segs.map((s) => ({ index: s.index, name: name(s.index), start: iso(ms(s.startJd)), end: iso(ms(s.endJd)) }));

  const days: CalDay[] = [];
  for (let i = PAD; i < PAD + n; i++) {
    const k = kdays[i], date = padded[i];
    const masa = masaAt(lum, jd(k.sunrise));
    const tithis = within(tl.tithi, k);
    days.push({
      date, weekday: k.weekday,
      sunrise: iso(k.sunrise), sunset: iso(k.sunset),
      moonrise: k.moonrise != null ? iso(k.moonrise) : null,
      moonset: k.moonset != null ? iso(k.moonset) : null,
      tithi: tithiSpan(cat, tithis[0].index + 1, ms(tithis[0].startJd), ms(tithis[0].endJd)),
      tithis: tithis.map((s) => tithiSpan(cat, s.index + 1, ms(s.startJd), ms(s.endJd))),
      nakshatras: named(within(tl.nakshatra, k), (x) => cat.nakshatra[x]?.name ?? ""),
      yogas: named(within(tl.yoga, k), (x) => cat.yoga[x]?.name ?? ""),
      karanas: named(within(tl.karana, k), (x) => cat.karana[karanaIndexFromSlot(x)]?.name ?? ""),
      masa: { amanta: northMonth(masa.amantaId), purnimanta: northMonth(masa.pId), adhika: masa.isAdhika },
      samvat: { vikram: masa.vikramSamvat, shaka: masa.shakaSamvat, samvatsara: SAMVATSARA[masa.samvatsaraId] ?? samvatsaraOfShaka(masa.shakaSamvat) },
      regional: regionalFor(system, masa, date, lum, tz, kaalDay),
      observances: [
        ...observances.filter((o) => o.observedOn === date),
        ...observances.filter((o) => o.differs && o.tithiDate === date).map((o) => ({ ...o, on: "tithi" as const })),
      ],
      festivals: byDate.get(date) ?? [],
    });
  }

  const uniq = <T,>(xs: T[]) => [...new Set(xs)];
  return {
    year, month: monthNum, lat, lon, tz, system,
    precision: provider.precision,
    header: {
      months: uniq(days.map((d) => d.regional.month)),
      era: uniq(days.map((d) => `${d.regional.era} ${d.regional.year}`)).join(" / "),
    },
    days,
  };
}
