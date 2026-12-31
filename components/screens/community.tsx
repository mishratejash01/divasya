"use client";
/* eslint-disable @next/next/no-img-element */

// ============================================================================
//  Community (design-preview/community.html). A calm white feed of thoughts,
//  prayers, darshan and festival moments: a prompt to share, topic chips,
//  posts with up to four photos, Like ("Liked by Meera and others", never a
//  number), Comment, Repost with an optional one-line thought, WhatsApp
//  share and a "..." menu to report, block or hide. A post opens on its own
//  page with comments and one level of replies. Tapping a name opens a mini
//  profile with Posts and Reposts.
//
//  Everything comes from /api/community/* (migration 028). Signed out, the
//  feed is read-only and any action leads to sign in. If the API cannot be
//  reached the page says so in one line with Try again; it never crashes.
// ============================================================================

import { useCallback, useEffect, useRef, useState } from "react";
import { CaretLeft, CheckCircle, Image as ImageIcon } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import { ImageLightbox } from "../image-lightbox";
import {
  FILTERS, displayName, isId, shareText,
  type FeedItem, type FeedPage, type FeedPost, type Filter, type Person, type ReportReason,
} from "@/lib/community";
import { api, hasAgreed, readHidden, setAgreed, writeHidden } from "@/lib/community-client";
import { Avatar, PostCard, RepostHead, type CardActions } from "../community/post-card";
import { PostDetail } from "../community/post-detail";
import { ComposeSheet } from "../community/compose";
import { CommunitySheet, type SheetActions, type SheetState } from "../community/sheets";
import s from "./community.module.css";

type Status = "loading" | "ready" | "failed";

export function CommunityScreen() {
  const { back, go, haptic, user, profile, deityId, screen } = useApp();
  const me: Person | null = user
    ? { id: user.id, name: displayName(profile?.name), deity: profile?.deity_id || deityId || "ganesha" }
    : null;

  const [filter, setFilter] = useState<Filter>("all");
  const [items, setItems] = useState<FeedItem[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [loadingMore, setLoadingMore] = useState(false);
  const [stubs, setStubs] = useState<Record<string, "hidden" | "reported">>({});
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [thoughtFor, setThoughtFor] = useState<string | null>(null);
  const [open, setOpen] = useState<FeedPost | null>(null);
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [composing, setComposing] = useState(false);
  const [viewer, setViewer] = useState<{ images: string[]; index: number } | null>(null);
  const [toast, setToast] = useState<{ msg: string; key: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const reqRef = useRef(0);

  const say = useCallback((msg: string) => setToast({ msg, key: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => { setHiddenIds(readHidden()); }, []);

  // ── the feed ──
  const load = useCallback(async (f: Filter, cursor: string | null) => {
    const id = ++reqRef.current;
    if (cursor) setLoadingMore(true); else setStatus("loading");
    const q = new URLSearchParams({ topic: f });
    if (cursor) q.set("cursor", cursor);
    const r = await api<FeedPage>(`/api/community/feed?${q}`);
    if (id !== reqRef.current) return;
    setLoadingMore(false);
    if (!r.ok) { if (!cursor) setStatus("failed"); return; }
    setItems((old) => {
      if (!cursor) return r.data.items;
      const seen = new Set(old.map((x) => x.key));
      return [...old, ...r.data.items.filter((x) => !seen.has(x.key))];
    });
    setNext(r.data.next);
    setStatus("ready");
  }, []);

  useEffect(() => { void load(filter, null); }, [filter, load, user?.id]);

  // the next page when the bottom comes into view
  useEffect(() => {
    const el = sentinelRef.current, root = scrollRef.current;
    if (!el || !root || !next || status !== "ready") return;
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting) && !loadingMore) void load(filter, next);
    }, { root, rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [next, status, loadingMore, filter, load]);

  // a shared link (?post=<id>) opens that post
  const deepPost = typeof screen.params?.post === "string" ? screen.params.post : null;
  useEffect(() => {
    if (!isId(deepPost)) return;
    let live = true;
    void api<{ post: FeedPost }>(`/api/community/post?id=${encodeURIComponent(deepPost)}`).then((r) => {
      if (live && r.ok) setOpen(r.data.post);
      else if (live) say("This post is no longer available");
    });
    return () => { live = false; };
  }, [deepPost, say]);

  // the guidelines, once, the first time a signed-in person comes here
  useEffect(() => {
    if (user && !hasAgreed()) setSheet({ kind: "guidelines", then: null });
  }, [user]);

  // ── helpers ──
  const patchPost = useCallback((id: string, patch: Partial<FeedPost>) => {
    setItems((list) => list.map((x) => (x.post.id === id ? { ...x, post: { ...x.post, ...patch } } : x)));
    setOpen((p) => (p && p.id === id ? { ...p, ...patch } : p));
  }, []);

  const needSignIn = useCallback(() => { haptic("light"); go("signin"); }, [go, haptic]);

  const openCompose = () => {
    if (!user) { needSignIn(); return; }
    if (!hasAgreed()) { setSheet({ kind: "guidelines", then: "compose" }); return; }
    setComposing(true);
  };

  // "Write a post" (Home's Community band, and its prompt) opens the composer
  const wantsCompose = screen.params?.compose === true;
  const composeAsked = useRef(false);
  useEffect(() => {
    if (!wantsCompose || composeAsked.current) return;
    composeAsked.current = true;
    openCompose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsCompose]);

  // ── what a card can do ──
  const act: CardActions = {
    like: async (p) => {
      if (!user) { needSignIn(); return; }
      const on = !p.likedByMe;
      if (on) haptic("light");
      patchPost(p.id, { likedByMe: on });
      const r = await api("/api/community/like", { method: on ? "POST" : "DELETE", body: { postId: p.id } });
      if (!r.ok) { patchPost(p.id, { likedByMe: !on }); say("Could not save that. Please try again."); }
    },
    comment: (p, focus) => {
      setThoughtFor(null);
      setOpen(p);
      if (focus && !user) needSignIn();
    },
    repost: async (p) => {
      if (!user) { needSignIn(); return; }
      if (p.repostedByMe) {
        patchPost(p.id, { repostedByMe: false });
        setThoughtFor(null);
        const r = await api("/api/community/repost", { method: "DELETE", body: { postId: p.id } });
        if (!r.ok) { patchPost(p.id, { repostedByMe: true }); say("Could not save that. Please try again."); return; }
        setItems((list) => list.filter((x) => !(x.repost && x.repost.by.id === user.id && x.post.id === p.id)));
        say("Repost removed");
        return;
      }
      haptic("light");
      patchPost(p.id, { repostedByMe: true });
      const r = await api("/api/community/repost", { method: "POST", body: { postId: p.id } });
      if (!r.ok) { patchPost(p.id, { repostedByMe: false }); say("Could not save that. Please try again."); return; }
      setThoughtFor(p.id);
      say("Reposted");
    },
    addThought: async (p, thought) => {
      setThoughtFor(null);
      const t = thought.trim();
      if (!t) return;
      const r = await api<{ thought: string | null }>("/api/community/repost", { method: "POST", body: { postId: p.id, thought: t } });
      if (!r.ok) { say("Could not add the thought. Please try again."); return; }
      setItems((list) => list.map((x) => (x.repost && x.repost.by.id === user?.id && x.post.id === p.id
        ? { ...x, repost: { ...x.repost, thought: r.data.thought } } : x)));
      say("Thought added to your repost");
    },
    skipThought: () => setThoughtFor(null),
    share: (p) => {
      haptic("light");
      window.open(`https://wa.me/?text=${encodeURIComponent(shareText(p))}`, "_blank");
    },
    menu: (p) => {
      if (!user) { needSignIn(); return; }
      setSheet({ kind: "menu", post: p });
    },
    profile: (person) => setSheet({ kind: "profile", person, isMe: !!user && person.id === user.id }),
    photos: (images, index) => setViewer({ images, index }),
  };

  // ── what the sheets can do ──
  const sheetAct: SheetActions = {
    close: () => setSheet(null),
    open: (nxt) => setSheet(nxt),
    hide: (p) => {
      setSheet(null);
      setStubs((m) => ({ ...m, [p.id]: "hidden" }));
      setHiddenIds((h) => { const n = [...h.filter((x) => x !== p.id), p.id]; writeHidden(n); return n; });
      if (open?.id === p.id) setOpen(null);
    },
    report: async (p, reason: ReportReason, note) => {
      const r = await api("/api/community/report", { method: "POST", body: { postId: p.id, reason, note: reason === "other" ? note : "" } });
      if (!r.ok) return false;
      setStubs((m) => ({ ...m, [p.id]: "reported" }));
      if (open?.id === p.id) setOpen(null);
      setSheet({ kind: "reported" });
      return true;
    },
    block: async (person) => {
      const r = await api("/api/community/block", { method: "POST", body: { userId: person.id } });
      if (!r.ok) return false;
      setSheet(null);
      setItems((list) => list.filter((x) => x.post.author.id !== person.id && x.repost?.by.id !== person.id));
      if (open?.author.id === person.id) setOpen(null);
      say(`${person.name} is blocked`);
      return true;
    },
    remove: async (p) => {
      const r = await api("/api/community/post", { method: "DELETE", body: { id: p.id } });
      if (!r.ok) return false;
      setSheet(null);
      setItems((list) => list.filter((x) => x.post.id !== p.id));
      if (open?.id === p.id) setOpen(null);
      say("Your post is deleted");
      return true;
    },
    agree: (then) => {
      setAgreed();
      setSheet(null);
      if (then === "compose") window.setTimeout(() => setComposing(true), 280);
    },
    openPost: (p) => { setSheet(null); setThoughtFor(null); setOpen(p); },
  };

  function undoHide(id: string) {
    setStubs((m) => { const n = { ...m }; delete n[id]; return n; });
    setHiddenIds((h) => { const n = h.filter((x) => x !== id); writeHidden(n); return n; });
  }

  function posted(p: FeedPost) {
    setComposing(false);
    // the success haptic and its sound played as the post went up (feel("posted") in compose)
    say("Your post is live");
    if (filter !== "all") { setFilter("all"); return; }
    setItems((list) => [{ key: p.id, at: p.createdAt, post: p, repost: null }, ...list]);
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ── the feed, item by item ──
  const shown: React.ReactNode[] = [];
  for (const it of items) {
    const id = it.post.id;
    const stub = stubs[id];
    if (stub) {
      if (!it.repost) {
        shown.push(
          <div key={`stub-${it.key}`} className={s.stub}>
            <span>{stub === "reported" ? "Thank you. This post is hidden while we look at it." : "Post hidden"}</span>
            {stub === "hidden" && <button type="button" onClick={() => undoHide(id)}>Undo</button>}
          </div>,
        );
      }
      continue;
    }
    if (hiddenIds.includes(id)) continue;
    if (it.repost) {
      shown.push(
        <RepostHead
          key={`h-${it.key}`}
          by={it.repost.by}
          thought={it.repost.thought}
          isMe={!!user && it.repost.by.id === user.id}
          onProfile={() => act.profile(it.repost!.by)}
        />,
      );
    }
    shown.push(<PostCard key={it.key} post={it.post} thoughtOpen={thoughtFor === id && !open} act={act} />);
  }

  return (
    <div className={s.page} data-i18n-new>
      <section className={s.view} hidden={!!open}>
        <div className={s.head}>
          <button type="button" className={s.ic} onClick={back} aria-label="Back"><CaretLeft size={20} weight="bold" /></button>
          <b>Community</b>
          <span className={s.ic} />
        </div>
        <div ref={scrollRef} className={cx(s.scroll, s.feedScroll, "no-scrollbar")}>
          <div className={s.inner}>
            <div className={s.prompt} role="button" tabIndex={0} onClick={openCompose} onKeyDown={(e) => { if (e.key === "Enter") openCompose(); }}>
              <button
                type="button"
                aria-label="Your posts"
                onClick={(e) => { e.stopPropagation(); if (me) act.profile(me); else needSignIn(); }}
              >
                <Avatar person={me} />
              </button>
              <span>Share a thought</span>
              <ImageIcon size={22} />
            </div>

            <div className={cx(s.chips, "no-scrollbar")}>
              {FILTERS.map((f) => (
                <button key={f.id} type="button" data-feel="select" className={cx(f.id === filter && s.on)} onClick={() => { if (f.id !== filter) setFilter(f.id); }}>
                  {f.label}
                </button>
              ))}
            </div>

            {status === "loading" && items.length === 0 ? (
              <p className={s.loading}>Loading</p>
            ) : status === "failed" ? (
              <div className={s.empty}>
                Community is not available right now.
                <button type="button" className={s.retry} onClick={() => void load(filter, null)}>Try again</button>
              </div>
            ) : shown.length === 0 ? (
              <div className={s.empty}>
                <img src="/spot/journal.webp" alt="" />
                Nothing here yet. Be the first to share.
              </div>
            ) : (
              <>
                {shown}
                <div ref={sentinelRef} />
                {loadingMore && <p className={s.loading}>Loading</p>}
              </>
            )}
          </div>
        </div>
      </section>

      {open && (
        <PostDetail
          key={open.id}
          post={open}
          me={me}
          thoughtOpen={thoughtFor === open.id}
          act={act}
          onBack={() => { setThoughtFor(null); setOpen(null); }}
          needSignIn={needSignIn}
          haptic={haptic}
          say={say}
        />
      )}

      {composing && me && (
        <ComposeSheet userId={me.id} deity={me.deity} onClose={() => setComposing(false)} onPosted={posted} />
      )}

      <CommunitySheet sheet={sheet} act={sheetAct} />

      {viewer && <ImageLightbox images={viewer.images} index={viewer.index} onClose={() => setViewer(null)} />}

      {toast && (
        <div key={toast.key} className={s.toast} role="status"><CheckCircle size={20} weight="fill" /><span>{toast.msg}</span></div>
      )}
    </div>
  );
}
