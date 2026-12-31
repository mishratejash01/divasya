"use client";

import { useEffect, useRef, useState } from "react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import { PageHeader } from "../page-header";
import { Iconify } from "../iconify";
import { PremiumGate } from "../premium-gate";
import { PlaceInput } from "../place-input";
import { MatchingReportButton, type ReportPerson } from "../report-button";
import { authHeaders } from "@/lib/premium-client";
import { KOOTA_MEANING, NADI_NAME, VERDICT_COPY, fmtPts, mangalLabel, moonLord } from "@/lib/reports/copy";
import type { MatchResult } from "@/lib/reports/match";
import type { MangalRef, MangalResult } from "@/lib/matching/mangal";

type Who = "groom" | "bride";
interface PersonForm { name: string; dob: string; tob: string; place: string }
const EMPTY: PersonForm = { name: "", dob: "", tob: "", place: "" };

// Every message is one whole sentence per person, so each translates as is.
const FIELD_ERROR: Record<Who, Record<string, string>> = {
  groom: {
    invalid_dob: "Enter the groom's date of birth.",
    invalid_tob: "The groom's time of birth is not valid.",
    place_required: "Enter the groom's place of birth.",
    place_not_found: "The groom's place of birth could not be found. Try the nearest city.",
    invalid_name: "The groom's name is too long.",
  },
  bride: {
    invalid_dob: "Enter the bride's date of birth.",
    invalid_tob: "The bride's time of birth is not valid.",
    place_required: "Enter the bride's place of birth.",
    place_not_found: "The bride's place of birth could not be found. Try the nearest city.",
    invalid_name: "The bride's name is too long.",
  },
};

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// The same checks the server makes, so most mistakes are caught before a call.
function checkPerson(p: PersonForm): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.dob) || p.dob < "1900-01-01" || p.dob > today()) return "invalid_dob";
  if (p.tob && !/^([01]\d|2[0-3]):[0-5]\d$/.test(p.tob)) return "invalid_tob";
  if (p.place.trim().length < 2) return "place_required";
  if (p.name.trim().length > 60) return "invalid_name";
  return null;
}

const toReport = (p: PersonForm): ReportPerson => ({ name: p.name.trim(), dob: p.dob, tob: p.tob || null, place: p.place.trim() });

export function MatchingScreen() {
  const { back } = useApp();
  return (
    <div className="h-full overflow-y-auto no-scrollbar screen-bottom" data-i18n-new>
      <PageHeader
        title="Kundli Matching"
        subtitle="36 gunas, Mangal dosha, Nadi and Bhakoot"
        onBack={back}
        art="/home/tools/my-kundli.webp"
        gradient="linear-gradient(135deg, #7A2140 0%, #3E0E22 100%)"
        shadow="rgba(62,14,34,0.30)"
      />
      <PremiumGate product="matching">
        <Matcher />
      </PremiumGate>
    </div>
  );
}

function Matcher() {
  const { profile, haptic } = useApp();
  const [groom, setGroom] = useState<PersonForm>(EMPTY);
  const [bride, setBride] = useState<PersonForm>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // The result and the exact details it was computed from (the PDF uses these).
  const [done, setDone] = useState<{ match: MatchResult; groom: ReportPerson; bride: ReportPerson } | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const mine: PersonForm | null = profile?.dob
    ? { name: profile.name ?? "", dob: profile.dob, tob: profile.tob ?? "", place: profile.birthplace ?? "" }
    : null;

  // Fill the person's own side once their profile arrives, if still blank.
  const filled = useRef(false);
  useEffect(() => {
    if (filled.current || !mine) return;
    filled.current = true;
    if (profile?.gender === "m") setGroom((g) => (g.dob ? g : mine));
    if (profile?.gender === "f") setBride((b) => (b.dob ? b : mine));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, profile?.dob]);

  async function submit() {
    if (busy) return;
    const ge = checkPerson(groom), be = checkPerson(bride);
    if (ge) { setErr(FIELD_ERROR.groom[ge]); return; }
    if (be) { setErr(FIELD_ERROR.bride[be]); return; }
    haptic(10);
    setBusy(true);
    setErr(null);
    const g = toReport(groom), b = toReport(bride);
    try {
      const r = await fetch("/api/matching", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ groom: g, bride: b }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        const who = d.who as Who | undefined;
        setErr(
          r.status === 401 ? "Please sign in to use Kundli Matching."
            : r.status === 402 ? "Kundli Matching is a premium feature."
            : who && FIELD_ERROR[who]?.[d.error] ? FIELD_ERROR[who][d.error]
            : "Could not match the kundlis right now. Please try again.",
        );
        return;
      }
      setDone({ match: d as MatchResult, groom: g, bride: b });
      requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch {
      setErr("Could not match the kundlis right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div ref={topRef} className="scroll-mt-24">
        <Result m={done.match} groom={done.groom} bride={done.bride} onEdit={() => { haptic(6); setDone(null); }} />
      </div>
    );
  }

  return (
    <div ref={topRef} className="scroll-mt-24">
      <div className="gutter pt-4">
        <p className="measure text-[12.5px] leading-snug text-muted">
          Enter both birth details. The Moon of each chart is compared across the eight kootas of Ashtakoota Guna Milan, and Mars is checked for Mangal dosha.
        </p>
      </div>
      <div className="gutter grid items-start gap-3 pt-3 lg:grid-cols-2">
        <PersonCard title="Groom" value={groom} onChange={(p) => { setErr(null); setGroom(p); }} mine={mine} />
        <PersonCard title="Bride" value={bride} onChange={(p) => { setErr(null); setBride(p); }} mine={mine} />
      </div>
      {err && <p className="gutter pt-3 text-center text-[12px] text-[var(--avoid)]">{err}</p>}
      <div className="gutter pt-4 lg:mx-auto lg:max-w-md">
        <button
          onClick={submit}
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[14px] font-medium btn-saffron disabled:opacity-60"
        >
          <Iconify icon="solar:hearts-bold-duotone" width={18} height={18} />
          <span>{busy ? "Casting both charts…" : "Match the kundlis"}</span>
        </button>
        <p className="mt-2 text-center text-[10.5px] leading-snug text-muted">
          Without a birth time the Moon is read for noon, and the Lagna is left out of Mangal dosha.
        </p>
      </div>
    </div>
  );
}

const input = "mt-1 w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-[var(--muted-2)]";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block rounded-xl border border-[var(--tile-line)] px-3 py-2.5 transition-colors focus-within:border-[var(--icon-ink)]">
      <span className="eyebrow block text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[10px] leading-tight text-[var(--muted-2)]">{hint}</span>}
    </label>
  );
}

function PersonCard({ title, value, onChange, mine }: {
  title: "Groom" | "Bride";
  value: PersonForm;
  onChange: (p: PersonForm) => void;
  mine: PersonForm | null;
}) {
  const set = (k: keyof PersonForm) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [k]: e.target.value });
  return (
    <section className="rounded-2xl border border-[var(--line-card)] p-3">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="section-title lg:text-[16px]">{title}</h3>
        {mine && (
          <button onClick={() => onChange(mine)} className="flex items-center gap-1 text-[12px] font-medium text-[var(--bhagwa)]">
            <Iconify icon="solar:user-check-rounded-bold-duotone" width={15} height={15} />
            <span>Use my details</span>
          </button>
        )}
      </div>
      <div className="grid gap-2.5">
        <Field label="Name">
          <input value={value.name} onChange={set("name")} className={input} placeholder="Full name" maxLength={60} translate="no" />
        </Field>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Date of birth">
            <input type="date" value={value.dob} onChange={set("dob")} className={input} min="1900-01-01" max={today()} />
          </Field>
          <Field label="Time of birth" hint="Leave empty if not known.">
            <input type="time" value={value.tob} onChange={set("tob")} className={input} />
          </Field>
        </div>
        <Field label="Place of birth" hint="City is enough. It fixes the Lagna and the time zone.">
          <PlaceInput value={value.place} onChange={(v) => onChange({ ...value, place: v })} className={input} placeholder="e.g. Varanasi, Uttar Pradesh" maxLength={120} />
        </Field>
      </div>
    </section>
  );
}

// ── result ─────────────────────────────────────────────────────────────────

function Result({ m, groom, bride, onEdit }: { m: MatchResult; groom: ReportPerson; bride: ReportPerson; onEdit: () => void }) {
  const [vTitle, vLine] = VERDICT_COPY[m.verdict];
  const good = m.total >= 18;
  return (
    <>
      {/* the pair, with a way back to the form */}
      <div className="gutter pt-4">
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--line-card)] px-3.5 py-3">
          <div className="min-w-0 flex-1 text-[13px] text-ink">
            <PairName role="Groom" name={m.groom.name} />
            <PairName role="Bride" name={m.bride.name} />
          </div>
          <button onClick={onEdit} className="flex shrink-0 items-center gap-1 text-[12.5px] font-medium text-[var(--bhagwa)]">
            <Iconify icon="solar:pen-2-bold-duotone" width={15} height={15} />
            <span>Change details</span>
          </button>
        </div>
      </div>

      {/* score */}
      <div className="gutter pt-3">
        <div className="rounded-2xl p-4" style={{ background: "var(--surface-2)", border: "1px solid var(--line-card)" }}>
          <div className="flex items-end gap-4">
            <div className="shrink-0">
              <div className="flex items-baseline gap-1">
                <span className="font-display tnum text-[44px] leading-none text-[var(--bhagwa)]">{fmtPts(m.total)}</span>
                <span className="tnum text-[15px] text-muted">/ 36</span>
              </div>
              <div className="eyebrow mt-1 text-muted">Guna Milan score</div>
            </div>
            <div className="min-w-0 flex-1 pb-0.5">
              <div className="font-display text-[16px] leading-tight" style={{ color: good ? "var(--ink)" : "var(--avoid)" }}>{vTitle}</div>
              <p className="mt-1 text-[12px] leading-snug text-muted">{vLine}</p>
            </div>
          </div>
          <div className="relative mt-4 h-1.5 rounded-full bg-white">
            <div className="h-1.5 rounded-full bg-[var(--bhagwa)]" style={{ width: `${(m.total / 36) * 100}%` }} />
            {/* the traditional threshold */}
            <div className="absolute -top-1 h-3.5 w-px bg-[var(--ink)]" style={{ left: "50%" }} />
          </div>
          <div className="relative mt-1 h-3 text-[10px] text-muted">
            <span className="tnum absolute -translate-x-1/2" style={{ left: "50%" }}>18</span>
          </div>
        </div>
      </div>

      {/* both people */}
      <div className="gutter grid grid-cols-2 gap-2.5 pt-3">
        <PersonSummaryCard role="Groom" p={m.groom} nadi={NADI_NAME[m.nadi.groom]} />
        <PersonSummaryCard role="Bride" p={m.bride} nadi={NADI_NAME[m.nadi.bride]} />
      </div>

      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-1">
        {/* the eight kootas */}
        <div className="gutter pt-5">
          <h3 className="section-title mb-2.5 lg:text-[16px]">The eight kootas</h3>
          <div className="overflow-hidden rounded-xl border border-[var(--line-strong)]">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="text-[11.5px] font-medium text-ink" style={{ background: "var(--surface-2)" }}>
                  <th className="px-3.5 py-2.5 font-medium">Koota and what it looks at</th>
                  <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-medium">Points</th>
                </tr>
              </thead>
              <tbody>
                {m.kootas.map((k) => (
                  <tr key={k.id} className="border-t border-[var(--line)]">
                    <td className="px-3.5 py-2.5 align-top">
                      <div className="font-medium text-ink">{k.koota}</div>
                      <div className="mt-0.5 text-[11.5px] leading-snug text-muted">{KOOTA_MEANING[k.id]}</div>
                    </td>
                    <td
                      className="tnum whitespace-nowrap px-3.5 py-2.5 text-right align-top font-medium"
                      style={{ color: k.points === 0 ? "var(--avoid)" : k.points === k.max ? "var(--good)" : "var(--ink)" }}
                    >
                      {`${fmtPts(k.points)} of ${k.max}`}
                    </td>
                  </tr>
                ))}
                <tr className="border-t border-[var(--line-strong)]">
                  <td className="px-3.5 py-2.5 font-medium text-ink">Total</td>
                  <td className="tnum whitespace-nowrap px-3.5 py-2.5 text-right font-medium text-[var(--bhagwa)]">{`${fmtPts(m.total)} of 36`}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <DoshaBlock title="Nadi" points={m.kootas.find((k) => k.id === "nadi")} ok={!m.nadi.dosha || m.nadi.exception != null}>
            {nadiSentence(m)}
          </DoshaBlock>
          <DoshaBlock title="Bhakoot" points={m.kootas.find((k) => k.id === "bhakoot")} ok={!m.bhakoot.dosha || m.bhakoot.cancelled}>
            {bhakootSentence(m)}
          </DoshaBlock>
          <MangalBlock m={m} />
        </div>
      </div>

      <div className="gutter pt-6 lg:mx-auto lg:max-w-md">
        <MatchingReportButton groom={groom} bride={bride} />
      </div>

      <p className="gutter measure pt-5 text-[11px] leading-snug text-muted lg:mx-auto lg:text-center">
        Guna Milan compares the two Moons only. A full reading also weighs both birth charts, the 7th house and its lord, and the dashas each person is running.
      </p>
    </>
  );
}

function PairName({ role, name }: { role: "Groom" | "Bride"; name: string }) {
  return (
    <div className="flex min-w-0 items-baseline gap-1.5">
      <span className="eyebrow shrink-0 text-muted">{role}</span>
      {name ? <span className="truncate font-medium" translate="no">{name}</span> : <span className="text-muted">Name not given</span>}
    </div>
  );
}

function PersonSummaryCard({ role, p, nadi }: { role: "Groom" | "Bride"; p: MatchResult["groom"]; nadi: string }) {
  const rows: [string, string][] = [
    ["Moon sign", p.moon.rashi],
    ["Nakshatra", `${p.moon.nakshatra}, pada ${p.moon.pada}`],
    ["Nadi", nadi],
    ["Lagna", p.lagna.sign],
  ];
  return (
    <div className="min-w-0 rounded-2xl border border-[var(--line-strong)] px-3 py-3">
      <div className="eyebrow text-[var(--bhagwa)]">{role}</div>
      {rows.map(([a, b]) => (
        <div key={a} className="mt-1.5">
          <div className="text-[10.5px] text-muted">{a}</div>
          <div className="text-[12.5px] leading-tight text-ink">{b}</div>
        </div>
      ))}
      {p.approximate && <p className="mt-2 text-[10px] leading-tight text-[var(--avoid)]">Birth time not given: noon assumed, the Lagna is approximate.</p>}
    </div>
  );
}

function DoshaBlock({ title, points, ok, children }: {
  title: string;
  points?: { points: number; max: number };
  ok: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="gutter pt-5">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <h3 className="section-title lg:text-[16px]">{title}</h3>
        {points && (
          <span className="tnum text-[12.5px] font-medium" style={{ color: points.points === points.max ? "var(--good)" : ok ? "var(--ink)" : "var(--avoid)" }}>
            {`${fmtPts(points.points)} of ${points.max}`}
          </span>
        )}
      </div>
      <p className="measure text-[12.5px] leading-relaxed text-[var(--ink-dim)]">{children}</p>
    </div>
  );
}

const REF_LABEL: Record<MangalRef, string> = { lagna: "From Lagna", moon: "From Moon", venus: "From Venus" };

function MangalBlock({ m }: { m: MatchResult }) {
  const cell = (r: MangalResult, ref: MangalRef) => {
    const h = r.houses[ref];
    if (h == null) return <span className="text-muted">Time not known</span>;
    return r.triggered.includes(ref)
      ? <span className="font-medium text-[var(--avoid)]">{`House ${h}, dosha`}</span>
      : <span className="text-ink">{`House ${h}`}</span>;
  };
  const result = (r: MangalResult) => (
    <span className="font-medium" style={{ color: r.manglik ? "var(--avoid)" : "var(--good)" }}>{mangalLabel(r)}</span>
  );
  const pair = m.mangal.pair;
  return (
    <div className="gutter pt-5">
      <h3 className="section-title mb-1 lg:text-[16px]">Mangal dosha</h3>
      <p className="mb-2.5 text-[11.5px] leading-snug text-muted">
        Mars&apos;s house counted from the Lagna, the Moon and Venus. Houses 1, 2, 4, 7, 8 and 12 carry the dosha.
      </p>
      <div className="overflow-hidden rounded-xl border border-[var(--line-strong)]">
        <table className="w-full border-collapse text-left text-[12.5px]">
          <thead>
            <tr className="text-[11.5px] text-ink" style={{ background: "var(--surface-2)" }}>
              <th className="px-3 py-2.5 font-medium"><span className="sr-only">Reference</span></th>
              <th className="px-3 py-2.5 font-medium">Groom</th>
              <th className="px-3 py-2.5 font-medium">Bride</th>
            </tr>
          </thead>
          <tbody>
            {(["lagna", "moon", "venus"] as const).map((ref) => (
              <tr key={ref} className="border-t border-[var(--line)]">
                <td className="whitespace-nowrap px-3 py-2.5 text-muted">{REF_LABEL[ref]}</td>
                <td className="tnum px-3 py-2.5">{cell(m.mangal.groom, ref)}</td>
                <td className="tnum px-3 py-2.5">{cell(m.mangal.bride, ref)}</td>
              </tr>
            ))}
            <tr className="border-t border-[var(--line-strong)]">
              <td className="px-3 py-2.5 text-muted">Result</td>
              <td className="px-3 py-2.5">{result(m.mangal.groom)}</td>
              <td className="px-3 py-2.5">{result(m.mangal.bride)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-2.5 flex items-start gap-2">
        <Iconify
          icon={pair.compatible ? "solar:check-circle-bold-duotone" : "solar:danger-circle-bold-duotone"}
          width={17}
          height={17}
          className={cx("mt-0.5 shrink-0", pair.compatible ? "text-[var(--good)]" : "text-[var(--avoid)]")}
        />
        <p className="measure text-[12.5px] leading-relaxed text-[var(--ink-dim)]">{
          pair.status === "mutual" ? "Both charts carry Mangal dosha, and two manglik charts balance each other: the tradition treats the pair as matched on this point."
            : pair.status === "groom_only" ? "The groom's chart carries Mangal dosha and the bride's does not. This is the mismatch the tradition warns about; its strength and the remedies are usually weighed with a jyotishi."
            : pair.status === "bride_only" ? "The bride's chart carries Mangal dosha and the groom's does not. This is the mismatch the tradition warns about; its strength and the remedies are usually weighed with a jyotishi."
            : "Neither chart carries an active Mangal dosha, so there is nothing to balance on this point."
        }</p>
      </div>
    </div>
  );
}

// One sentence per case, each a single literal or template.
function nadiSentence(m: MatchResult): string {
  const n = m.nadi;
  const g = NADI_NAME[n.groom], b = NADI_NAME[n.bride];
  if (!n.dosha) return `Different nadis, ${g} and ${b}, score the full 8 points: the tradition reads this as well-matched constitutions and good health for the couple and their children.`;
  switch (n.exception) {
    case "same_rashi":
      return `Both Moons are in ${g} nadi, which is Nadi dosha. A classical exception applies: the Moons share a rashi but not a nakshatra, and many jyotishis treat the dosha as cancelled.`;
    case "same_nakshatra_other_rashi":
      return `Both Moons are in ${g} nadi, which is Nadi dosha. A classical exception applies: the Moons share a nakshatra but fall in different rashis, and many jyotishis treat the dosha as cancelled.`;
    case "same_nakshatra_other_pada":
      return `Both Moons are in ${g} nadi, which is Nadi dosha. A classical exception applies: the Moons share a nakshatra but in different padas, and many jyotishis treat the dosha as cancelled.`;
    default:
      return `Both Moons are in ${g} nadi, which is Nadi dosha, the most weighted koota, traditionally linked with health and children. No classical exception applies, so families usually ask a jyotishi to study both full charts.`;
  }
}

function bhakootSentence(m: MatchResult): string {
  const bk = m.bhakoot;
  if (!bk.dosha) return `The Moon signs sit ${bk.pair} from each other, a favourable distance that scores the full 7 points: harmony in family life, affection and shared prosperity.`;
  if (bk.reason === "same_lord") return `The Moon signs sit ${bk.pair} from each other, which is Bhakoot dosha. Both signs are ruled by ${moonLord(m.groom.moon.rashiIndex)}, which classical texts accept as cancelling the dosha.`;
  if (bk.reason === "friendly_lords") return `The Moon signs sit ${bk.pair} from each other, which is Bhakoot dosha. Their lords, ${moonLord(m.groom.moon.rashiIndex)} and ${moonLord(m.bride.moon.rashiIndex)}, are natural friends, which classical texts accept as cancelling the dosha.`;
  const norm = bk.pair.split("/").map(Number).sort((a, b) => a - b).join("/");
  if (norm === "2/12") return `The Moon signs sit ${bk.pair} from each other, which is Bhakoot dosha, traditionally linked with strain over money and family. No cancelling condition applies.`;
  if (norm === "5/9") return `The Moon signs sit ${bk.pair} from each other, which is Bhakoot dosha, traditionally linked with differing outlooks and concerns about children. No cancelling condition applies.`;
  return `The Moon signs sit ${bk.pair} from each other, which is Bhakoot dosha, traditionally linked with friction and health worries. No cancelling condition applies.`;
}
