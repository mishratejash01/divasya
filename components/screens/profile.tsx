"use client";

import { useState, type ReactNode } from "react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import { PlaceInput } from "../place-input";
import { AcHead, authToken, useToast } from "../account/shared";
import { useCatalog, getDeities } from "@/lib/catalog";
import { DEITIES } from "@/lib/demo";
import { supabaseBrowser } from "@/lib/supabase";
import s from "../account/account.module.css";

/**
 * Birth details are not settings: they are the input to every chart, dasha and
 * muhurat the app computes. Saving here recomputes the rashi and janma
 * nakshatra from the engine, exactly as onboarding does.
 */
function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className={s.f}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

const GENDERS: [string, string][] = [["f", "Female"], ["m", "Male"], ["o", "Other"]];

/** A deity's round portrait; the first letter stands in if there is no art. */
function GodFace({ id, name }: { id: string; name: string }) {
  const [missing, setMissing] = useState(false);
  return (
    <i className={s.godFace}>
      {missing ? (
        <i>{name.replace(/^(Shri|Sri|Maa|Lord)\s+/i, "").charAt(0)}</i>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/spot/deity-${id}.webp`} alt="" loading="lazy" onError={() => setMissing(true)} />
      )}
    </i>
  );
}

export function ProfileScreen() {
  const { back, haptic, profile, completeOnboarding, logout } = useApp();
  const toast = useToast(70);

  // Account deletion lives here, one level deep, per Play policy: it must be
  // reachable in the app, not paraded on the Account page. Two taps: the first
  // arms for a few seconds, the second calls the server wipe.
  const [armDelete, setArmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const deleteAccount = async () => {
    if (deleting) return;
    if (!armDelete) {
      haptic(20);
      setArmDelete(true);
      setTimeout(() => setArmDelete(false), 6000);
      return;
    }
    setDeleting(true);
    try {
      const token = await authToken();
      if (!token) throw new Error("no session");
      const r = await fetch("/api/account/delete", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) throw new Error("delete failed");
      try {
        Object.keys(localStorage)
          .filter((k) => k.startsWith("divasya"))
          .forEach((k) => localStorage.removeItem(k));
      } catch { /* storage blocked: server data is gone regardless */ }
      await supabaseBrowser().auth.signOut().catch(() => {});
      await logout().catch(() => {});
    } catch {
      setDeleting(false);
      setArmDelete(false);
    }
  };
  const deities = useCatalog(getDeities, DEITIES);

  const [name, setName] = useState(profile?.name ?? "");
  const [dob, setDob] = useState(profile?.dob ?? "");
  const [tob, setTob] = useState(profile?.tob ?? "");
  const [birthplace, setBirthplace] = useState(profile?.birthplace ?? "");
  const [current, setCurrent] = useState(profile?.current_location ?? "");
  const [gender, setGender] = useState(profile?.gender ?? "");
  const [deityId, setDeityId] = useState(profile?.deity_id ?? "krishna");
  const [saving, setSaving] = useState(false);

  const changed =
    name !== (profile?.name ?? "") || dob !== (profile?.dob ?? "") || tob !== (profile?.tob ?? "") ||
    birthplace !== (profile?.birthplace ?? "") || current !== (profile?.current_location ?? "") ||
    gender !== (profile?.gender ?? "") || deityId !== (profile?.deity_id ?? "krishna");

  async function save() {
    if (!changed || saving) return;
    haptic([10, 30, 10]);
    setSaving(true);
    try {
      // Recomputes rashi + nakshatra from the birth details before writing.
      await completeOnboarding({
        name: name.trim() || null,
        dob: dob || null,
        tob: tob || null,
        birthplace: birthplace.trim() || null,
        current_location: current.trim() || null,
        gender: gender || null,
        deity_id: deityId,
      });
      toast.show("Saved. Your chart is updated.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={s.screen}>
      <AcHead title="Your details" onBack={back} />
      <div className={cx(s.scroll, s.scrollFoot)}>
        <h3 className={s.h}>About you</h3>
        <Field label="Name">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" />
        </Field>
        <div className={s.seg} role="radiogroup" aria-label="Gender">
          {GENDERS.map(([v, l]) => (
            <button
              key={v}
              role="radio"
              aria-checked={gender === v}
              className={cx(gender === v && s.on)}
              onClick={() => { haptic(6); setGender(v); }}
            >
              {l}
            </button>
          ))}
        </div>

        <h3 className={s.h}>Birth details</h3>
        <Field label="Date of birth">
          <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
        </Field>
        <Field label="Time of birth" hint="The closer this is, the truer your chart.">
          <input type="time" value={tob} onChange={(e) => setTob(e.target.value)} />
        </Field>
        <Field label="Place of birth" hint="The city is enough.">
          <PlaceInput value={birthplace} onChange={setBirthplace} placeholder="For example Varanasi, Uttar Pradesh" />
        </Field>
        <Field label="Where you live now">
          <PlaceInput value={current} onChange={setCurrent} placeholder="City" />
        </Field>

        <h3 className={s.h}>Your deity</h3>
        <div className={s.gods}>
          {deities.map((d) => (
            <button
              key={d.id}
              className={cx(s.god, deityId === d.id && s.on)}
              onClick={() => { haptic(6); setDeityId(d.id); }}
              aria-pressed={deityId === d.id}
            >
              <GodFace id={d.id} name={d.name} />
              <span>{d.name}</span>
            </button>
          ))}
        </div>

        <button className={cx(s.del, armDelete && s.armed)} onClick={deleteAccount}>
          {deleting
            ? "Deleting your account"
            : armDelete
              ? "Tap again to delete your account for good"
              : "Delete my account"}
        </button>
      </div>

      <div className={s.foot}>
        <button className={s.cta} onClick={save} disabled={!changed || saving}>
          {saving ? "Saving" : "Save changes"}
        </button>
      </div>

      {toast.node}
    </div>
  );
}
