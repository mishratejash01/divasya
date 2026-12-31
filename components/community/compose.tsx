"use client";
/* eslint-disable @next/next/no-img-element */

// New post: a full-screen sheet over the app. Text, up to four photos from the
// phone (resized and uploaded to the person's own folder only when Post is
// tapped), a topic, and Post.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bank, Feather, FlowerLotus, HandsPraying, Image as ImageIcon, X } from "@phosphor-icons/react";
import { portalRoot } from "../portal-root";
import { MAX_PHOTOS, POST_MAX, TOPICS, photoRoom, type FeedPost, type Topic } from "@/lib/community";
import { api, uploadPhoto } from "@/lib/community-client";
import { cx } from "../ui";
import { Avatar } from "./post-card";
import { feel } from "@/lib/feel";
import s from "../screens/community.module.css";

const TOPIC_ICON: Record<Topic, typeof Feather> = { thought: Feather, prayer: HandsPraying, darshan: Bank, festival: FlowerLotus };

type Pick = { file: File; url: string };

export function ComposeSheet({ userId, deity, onClose, onPosted }: {
  userId: string;
  deity: string;
  onClose: () => void;
  onPosted: (post: FeedPost) => void;
}) {
  const [text, setText] = useState("");
  const [picks, setPicks] = useState<Pick[]>([]);
  const [topic, setTopic] = useState<Topic>("thought");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const picksRef = useRef(picks);
  useEffect(() => { picksRef.current = picks; }, [picks]);

  useEffect(() => {
    const t = window.setTimeout(() => textRef.current?.focus(), 380);
    return () => window.clearTimeout(t);
  }, []);
  // free the previews when the sheet goes
  useEffect(() => () => picksRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const room = photoRoom(picks.length);
    const next = Array.from(list).filter((f) => f.type.startsWith("image/")).slice(0, room)
      .map((file) => ({ file, url: URL.createObjectURL(file) }));
    setPicks((p) => [...p, ...next].slice(0, MAX_PHOTOS));
    setErr(null);
  }

  function unpick(i: number) {
    setPicks((p) => {
      const gone = p[i];
      if (gone) URL.revokeObjectURL(gone.url);
      return p.filter((_, j) => j !== i);
    });
  }

  const canPost = (text.trim().length > 0 || picks.length > 0) && !busy;

  async function publish() {
    if (!canPost) return;
    setBusy(true); setErr(null);
    try {
      let images: string[] = [];
      try {
        images = await Promise.all(picks.map((p) => uploadPhoto(userId, p.file)));
      } catch {
        setErr("Could not add the photos. Please try again.");
        return;
      }
      const r = await api<{ post: FeedPost }>("/api/community/post", { method: "POST", body: { text, topic, images } });
      if (r.ok) { feel("posted"); onPosted(r.data.post); return; }
      feel("error");
      setErr(r.status === 429 ? "You have shared a lot today. Please post again tomorrow." : "Could not post right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (typeof document === "undefined") return null;
  return createPortal(
    <section className={s.layer} role="dialog" aria-modal="true" aria-label="New post" data-i18n-new>
      <div className={s.chead}>
        <button type="button" className={s.ic} onClick={onClose} aria-label="Close"><X size={20} weight="bold" /></button>
        <b>New post</b>
        <button type="button" className={s.post} onClick={publish} disabled={!canPost}>{busy ? "Posting" : "Post"}</button>
      </div>
      <div className={cx(s.scroll, s.cbody, "no-scrollbar")}>
        <div className={s.who}>
          <Avatar deity={deity} />
          <textarea
            ref={textRef}
            rows={5}
            value={text}
            maxLength={POST_MAX}
            onChange={(e) => setText(e.target.value.slice(0, POST_MAX))}
            placeholder="Share a thought, a prayer or a darshan moment"
          />
        </div>
        {picks.length > 0 && (
          <div className={s.thumbs}>
            {picks.map((p, i) => (
              <div key={p.url} className={s.thumb}>
                <img src={p.url} alt="" />
                <button type="button" onClick={() => unpick(i)} aria-label="Remove photo"><X size={14} weight="bold" /></button>
              </div>
            ))}
          </div>
        )}
        <h3 className={s.h}>Topic</h3>
        <div className={s.topics}>
          {TOPICS.map((t) => {
            const Ic = TOPIC_ICON[t.id];
            return (
              <button key={t.id} type="button" className={cx(t.id === topic && s.on)} onClick={() => setTopic(t.id)} aria-pressed={t.id === topic}>
                <Ic size={20} />{t.label}
              </button>
            );
          })}
        </div>
        {err && <p className={s.cerr}>{err}</p>}
      </div>
      <div className={s.cfoot}>
        {picks.length < MAX_PHOTOS && (
          <button type="button" className={s.addph} onClick={() => fileRef.current?.click()}>
            <ImageIcon size={22} /><span>Add photos</span>
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }}
        />
      </div>
    </section>,
    portalRoot(),
  );
}
