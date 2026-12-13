// ============================================================================
//  DIVASYA · Calendar — search upcoming observances and festivals by name
//  Cheap scan: the tithi at each day's sunrise (one rise search + one anga
//  lookup per day) finds where each wanted tithi runs, including a kshaya
//  tithi that skips every sunrise; only around those hits are the full day
//  anchors computed and the same resolver as the grid applied.
// ============================================================================

import { getEphemeris } from "../astro/engine";
import { dateToJd, jdToDate } from "../astro/riseset";
import type { Luminaries } from "../astro/types";
import type { LumFn } from "../panchang/angas";
import { crossing, indexAt } from "./angas";
import { getCatalog } from "../panchang/catalog";
import { addDays, daysBetween, localDate, localMidnight, weekdayOf } from "./dates";
import { makeKaalDays } from "./days";
import { masaAt, regionalFor, resolveAll, tithiSpan, type CalendarOpts } from "./month";
import { OBSERVANCE_TITHIS, type Occurrence } from "./rules";
import type { ObservanceId, SearchHit } from "./types";

// Spellings people type, without spaces. "chaturthi" matches both Chaturthis.
const ALIASES: Record<ObservanceId, string[]> = {
  ekadashi: ["ekadashi", "ekadasi", "ekadeshi", "gyaras", "agiyaras"],
  purnima: ["purnima", "poornima", "pournami", "purnami", "pournima", "fullmoon"],
  amavasya: ["amavasya", "amavas", "amavasai", "amavasi", "amasya", "newmoon"],
  pradosh: ["pradosh", "pradosham", "pradosha", "pradoshvrat"],
  sankashti: ["sankashti", "sankashtichaturthi", "sankatahara", "sankasti", "sakatchauth", "chaturthi"],
  vinayaka: ["vinayakachaturthi", "vinayaka", "vinayak", "vinayaki", "chaturthi"],
  shivaratri: ["shivaratri", "shivratri", "sivaratri", "masikshivaratri", "masikshivratri"],
  kalashtami: ["kalashtami", "kalaashtami", "kaalashtami", "kalabhairav"],
};

export const normalise = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

export function matchObservances(query: string): ObservanceId[] {
  const q = normalise(query);
  if (q.length < 3) return [];
  return (Object.keys(ALIASES) as ObservanceId[]).filter((id) =>
    ALIASES[id].some((a) => a.startsWith(q) || q.startsWith(a)),
  );
}

export async function search(
  query: string, from: string, months = 12, lat: number, lon: number, tz: string, opts: CalendarOpts = {},
): Promise<SearchHit[]> {
  const system = opts.system ?? "north";
  const provider = await getEphemeris();
  const lum: LumFn = (jd: number): Luminaries => provider.luminaries(jd);
  const cat = await getCatalog();
  const kaalDay = makeKaalDays(provider, { lat, lon, tz });

  const fromD = new Date(`${from}T00:00:00Z`);
  const until = new Date(Date.UTC(fromD.getUTCFullYear(), fromD.getUTCMonth() + months, fromD.getUTCDate())).toISOString().slice(0, 10);
  const span = daysBetween(from, until);
  const hits: SearchHit[] = [];
  const q = normalise(query);

  const ids = matchObservances(query);
  if (ids.length) {
    // Sunrise of each civil day in [from − 3, until + 3] and the tithi then.
    const dates = Array.from({ length: span + 7 }, (_, i) => addDays(from, i - 3));
    const rise = dates.map((d) => {
      const jd0 = dateToJd(new Date(localMidnight(d, tz)));
      return provider.riseSet(jd0, "sun", lat, lon, { event: "rise" }) ?? jd0 + 6 / 24;
    });
    const tAt = rise.map((jd) => indexAt(lum, "tithi", jd) + 1);

    const wanted = new Set(ids.flatMap((id) => OBSERVANCE_TITHIS[id]));
    const occs: Occurrence[] = [];
    for (let i = 1; i < dates.length - 1; i++) {
      for (const T of wanted) {
        const fwd = (a: number, b: number) => (b - a + 30) % 30; // tithis advanced from a to b
        let startJd: number | null = null;
        if (tAt[i] === T && tAt[i - 1] !== T) startJd = crossing(lum, "tithi", rise[i], ((T - 1) * 12) % 360, -1);
        else if (tAt[i] !== T && fwd(tAt[i], T) > 0 && fwd(tAt[i], T) < fwd(tAt[i], tAt[i + 1])) {
          startJd = crossing(lum, "tithi", rise[i], ((T - 1) * 12) % 360, 1); // kshaya: no sunrise
        }
        if (startJd == null) continue;
        const endJd = crossing(lum, "tithi", startJd + 1e-4, (T * 12) % 360, 1);
        occs.push({ num: T, start: jdToDate(startJd).getTime(), end: jdToDate(endJd).getTime() });
      }
    }
    for (const o of occs) {
      // Two days before the tithi begins to three after: covers kshaya, vriddhi
      // and the day-before rule of Kalashtami.
      const d0 = addDays(localDate(o.start, tz), -2);
      const around = Array.from({ length: 6 }, (_, k) => kaalDay(addDays(d0, k)));
      const res = resolveAll([o], around, lum, cat, ids);
      for (const r of res) {
        if (r.observedOn < from || r.observedOn >= until) continue;
        const k = kaalDay(r.observedOn);
        const masa = masaAt(lum, dateToJd(new Date(k.sunrise)));
        hits.push({
          date: r.observedOn, weekday: weekdayOf(r.observedOn), name: r.name, kind: "observance", id: r.id,
          rule: r.rule, tithiDate: r.tithiDate, differs: r.differs, tithi: r.tithi,
          regionalMonth: regionalFor(system, masa, r.observedOn, lum, tz, kaalDay).month,
        });
      }
    }
  }

  if (q.length >= 3) {
    for (const f of opts.festivals ?? []) {
      const n = normalise(f.name);
      if (!(n.includes(q) || (n.length >= 4 && q.includes(n)))) continue;
      if (f.date < from || f.date >= until) continue;
      // The festival table also lists some vrats (Nirjala Ekadashi): keep the computed one.
      if (hits.some((h) => h.date === f.date && normalise(h.name) === n)) continue;
      const k = kaalDay(f.date);
      const jd = dateToJd(new Date(k.sunrise));
      const T = indexAt(lum, "tithi", jd) + 1;
      const s = crossing(lum, "tithi", jd, ((T - 1) * 12) % 360, -1), e = crossing(lum, "tithi", jd, (T * 12) % 360, 1);
      const masa = masaAt(lum, jd);
      hits.push({
        date: f.date, weekday: weekdayOf(f.date), name: f.name, kind: "festival", id: f.id,
        rule: null, tithiDate: null, differs: false,
        tithi: tithiSpan(cat, T, jdToDate(s), jdToDate(e)),
        regionalMonth: regionalFor(system, masa, f.date, lum, tz, kaalDay).month,
      });
    }
  }

  return hits.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}
