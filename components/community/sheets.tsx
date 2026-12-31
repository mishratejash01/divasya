"use client";
/* eslint-disable @next/next/no-img-element */

// The Community bottom sheets: the "..." menu, Report, Block, the first-time
// guidelines and a person's mini profile with Posts and Reposts.

import { useEffect, useState } from "react";
import { Check, EyeSlash, Flag, FlowerLotus, Heart, Prohibit, Storefront, Trash } from "@phosphor-icons/react";
import { BottomSheet } from "../bottom-sheet/bottom-sheet";
import { NOTE_MAX, REASONS, timeAgo, type FeedPost, type Person, type ProfilePage, type ReportReason } from "@/lib/community";
import { api } from "@/lib/community-client";
import { cx } from "../ui";
import { Avatar } from "./post-card";
import s from "../screens/community.module.css";

export type SheetState =
  | { kind: "menu"; post: FeedPost }
  | { kind: "report"; post: FeedPost }
  | { kind: "reported" }
  | { kind: "block"; person: Person }
  | { kind: "delete"; post: FeedPost }
  | { kind: "guidelines"; then: "compose" | null }
  | { kind: "profile"; person: Person; isMe: boolean };

export type SheetActions = {
  close: () => void;
  open: (next: SheetState) => void;
  hide: (post: FeedPost) => void;
  report: (post: FeedPost, reason: ReportReason, note: string) => Promise<boolean>;
  block: (person: Person) => Promise<boolean>;
  remove: (post: FeedPost) => Promise<boolean>;
  agree: (then: "compose" | null) => void;
  openPost: (post: FeedPost) => void;
};

export function CommunitySheet({ sheet, act }: { sheet: SheetState | null; act: SheetActions }) {
  // keep the last content while the sheet slides away
  const [last, setLast] = useState<SheetState | null>(sheet);
  useEffect(() => { if (sheet) setLast(sheet); }, [sheet]);
  const cur = sheet ?? last;
  return (
    <BottomSheet open={!!sheet} onClose={act.close} className={s.sheet}>
      <div data-i18n-new>
        {cur?.kind === "menu" && <MenuBody post={cur.post} act={act} />}
        {cur?.kind === "report" && <ReportBody key={cur.post.id} post={cur.post} act={act} />}
        {cur?.kind === "reported" && <ReportedBody act={act} />}
        {cur?.kind === "block" && <BlockBody person={cur.person} act={act} />}
        {cur?.kind === "delete" && <DeleteBody post={cur.post} act={act} />}
        {cur?.kind === "guidelines" && <GuidelinesBody then={cur.then} act={act} />}
        {cur?.kind === "profile" && <ProfileBody key={cur.person.id} person={cur.person} isMe={cur.isMe} act={act} />}
      </div>
    </BottomSheet>
  );
}

function MenuBody({ post, act }: { post: FeedPost; act: SheetActions }) {
  if (post.mine) {
    return (
      <button type="button" className={cx(s.mrow, s.bad)} onClick={() => act.open({ kind: "delete", post })}>
        <Trash size={24} />Delete post
      </button>
    );
  }
  return (
    <>
      <button type="button" className={cx(s.mrow, s.bad)} onClick={() => act.open({ kind: "report", post })}>
        <Flag size={24} />Report post
      </button>
      <button type="button" className={cx(s.mrow, s.bad)} onClick={() => act.open({ kind: "block", person: post.author })}>
        <Prohibit size={24} /><span translate="no">Block {post.author.name}</span>
      </button>
      <button type="button" className={s.mrow} onClick={() => act.hide(post)}>
        <EyeSlash size={24} />Hide post
      </button>
    </>
  );
}

function ReportBody({ post, act }: { post: FeedPost; act: SheetActions }) {
  const [pick, setPick] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  async function send() {
    if (!pick || busy) return;
    setBusy(true); setErr(false);
    const ok = await act.report(post, pick, note);
    setBusy(false);
    if (!ok) setErr(true);
  }
  return (
    <>
      <h2 className={s.shT}>Report post</h2>
      {REASONS.map((r) => (
        <button key={r.id} type="button" className={cx(s.radio, pick === r.id && s.on)} onClick={() => setPick(r.id)} aria-pressed={pick === r.id}>
          <span>{r.label}</span><i />
        </button>
      ))}
      {pick === "other" && (
        <textarea
          className={s.why}
          value={note}
          onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))}
          placeholder="Tell us what is wrong"
          autoFocus
        />
      )}
      {err && <p className={s.shP}>Could not send the report. Please try again.</p>}
      <button type="button" className={cx(s.btn, s.bad)} onClick={send} disabled={!pick || busy}>Send report</button>
    </>
  );
}

function ReportedBody({ act }: { act: SheetActions }) {
  return (
    <>
      <div className={s.done}>
        <i><Check size={30} weight="bold" /></i>
        <h2 className={s.shT}>Thank you for telling us</h2>
        <p className={s.shP}>Our team will look at this post. We have hidden it from your feed.</p>
      </div>
      <button type="button" className={s.btn} onClick={act.close}>Done</button>
    </>
  );
}

function BlockBody({ person, act }: { person: Person; act: SheetActions }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  return (
    <>
      <h2 className={s.shT} translate="no">Block {person.name}?</h2>
      <p className={s.shP}>You will not see each other&apos;s posts or comments. We will not tell them.</p>
      {err && <p className={s.shP}>Could not block right now. Please try again.</p>}
      <button
        type="button"
        className={cx(s.btn, s.bad)}
        disabled={busy}
        onClick={async () => { setBusy(true); setErr(false); const ok = await act.block(person); setBusy(false); if (!ok) setErr(true); }}
      >Block</button>
      <button type="button" className={cx(s.btn, s.plain)} onClick={act.close}>Cancel</button>
    </>
  );
}

function DeleteBody({ post, act }: { post: FeedPost; act: SheetActions }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  return (
    <>
      <h2 className={s.shT}>Delete this post?</h2>
      <p className={s.shP}>It will be gone for everyone, with its photos and comments.</p>
      {err && <p className={s.shP}>Could not delete right now. Please try again.</p>}
      <button
        type="button"
        className={cx(s.btn, s.bad)}
        disabled={busy}
        onClick={async () => { setBusy(true); setErr(false); const ok = await act.remove(post); setBusy(false); if (!ok) setErr(true); }}
      >Delete</button>
      <button type="button" className={cx(s.btn, s.plain)} onClick={act.close}>Cancel</button>
    </>
  );
}

function GuidelinesBody({ then, act }: { then: "compose" | null; act: SheetActions }) {
  return (
    <>
      <h2 className={s.shT}>Community guidelines</h2>
      <div className={s.rules}>
        <div><Heart size={26} />Be kind to everyone</div>
        <div><FlowerLotus size={26} />Keep it devotional</div>
        <div><Storefront size={26} />No ads or selling</div>
      </div>
      <button type="button" className={s.btn} onClick={() => act.agree(then)}>I agree</button>
    </>
  );
}

function ProfileBody({ person, isMe, act }: { person: Person; isMe: boolean; act: SheetActions }) {
  const [tab, setTab] = useState<"posts" | "reposts">("posts");
  const [page, setPage] = useState<ProfilePage | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let live = true;
    void api<ProfilePage>(`/api/community/profile?id=${encodeURIComponent(person.id)}`).then((r) => {
      if (!live) return;
      if (r.ok) { setPage(r.data); setState("ready"); } else setState("failed");
    });
    return () => { live = false; };
  }, [person.id]);

  const shown = page?.person ?? person;
  const item = (post: FeedPost, extra: string | null, at: string) => (
    <button key={`${post.id}-${at}`} type="button" className={s.mpitem} onClick={() => act.openPost(post)}>
      {post.images[0] && <img src={post.images[0]} alt="" loading="lazy" />}
      <span>
        <small>{timeAgo(at)}</small>
        {post.text && <p>{post.text}</p>}
        {extra && <em translate="no">{extra}</em>}
      </span>
    </button>
  );

  const list = tab === "posts"
    ? (page?.posts ?? []).map((p) => item(p, null, p.createdAt))
    : (page?.reposts ?? []).map((r) => item(r.post, `From ${r.post.mine ? "you" : r.post.author.name}${r.thought ? `, "${r.thought}"` : ""}`, r.at));

  return (
    <>
      <div className={s.mp}>
        <Avatar person={shown} size="big" />
        <h2 className={s.shT} translate="no">{isMe ? "Your posts" : shown.name}</h2>
      </div>
      <div className={s.mptabs}>
        <button type="button" data-feel="select" className={cx(tab === "posts" && s.on)} onClick={() => setTab("posts")}>Posts</button>
        <button type="button" data-feel="select" className={cx(tab === "reposts" && s.on)} onClick={() => setTab("reposts")}>Reposts</button>
      </div>
      {state === "loading" ? (
        <p className={cx(s.shP, s.mpnone)}>Loading</p>
      ) : state === "failed" ? (
        <p className={cx(s.shP, s.mpnone)}>Could not load this right now.</p>
      ) : list.length ? list : (
        <p className={cx(s.shP, s.mpnone)}>Nothing here yet.</p>
      )}
    </>
  );
}
