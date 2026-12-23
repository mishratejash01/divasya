"use client";

// A post on its own page: the post, its comments with Like and one level of
// replies, and the comment field at the bottom.

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowBendUpLeft, CaretLeft, Heart, PaperPlaneTilt } from "@phosphor-icons/react";
import { COMMENT_MAX, timeAgo, type CommentRow, type FeedPost, type Person } from "@/lib/community";
import { api } from "@/lib/community-client";
import { cx } from "../ui";
import { Avatar, PostCard, type CardActions } from "./post-card";
import s from "../screens/community.module.css";

export function PostDetail({ post, me, thoughtOpen, act, onBack, needSignIn, haptic, say }: {
  post: FeedPost;
  /** the signed-in person, or null for a guest */
  me: Person | null;
  thoughtOpen: boolean;
  act: CardActions;
  onBack: () => void;
  /** a guest tried to act: send them to sign in */
  needSignIn: () => void;
  haptic: (k: "light" | "success") => void;
  say: (msg: string) => void;
}) {
  const [comments, setComments] = useState<CommentRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [replyTo, setReplyTo] = useState<CommentRow | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  async function load() {
    setFailed(false);
    const r = await api<{ comments: CommentRow[] }>(`/api/community/comments?postId=${encodeURIComponent(post.id)}`);
    if (r.ok) setComments(r.data.comments); else setFailed(true);
  }
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id]);

  const threads = useMemo(() => {
    const list = comments ?? [];
    return list.filter((c) => !c.parentId).map((c) => ({ c, replies: list.filter((r) => r.parentId === c.id) }));
  }, [comments]);

  async function send() {
    const t = text.trim();
    if (!t || busy) return;
    if (!me) { needSignIn(); return; }
    setBusy(true);
    const r = await api<{ comment: CommentRow }>("/api/community/comments", {
      method: "POST", body: { postId: post.id, text: t, parentId: replyTo?.id ?? null },
    });
    setBusy(false);
    if (!r.ok) {
      say(r.status === 429 ? "You have commented a lot today. Please try tomorrow." : "Could not send. Please try again.");
      return;
    }
    const top = !replyTo;
    setComments((c) => [...(c ?? []), r.data.comment]);
    setFresh(r.data.comment.id);
    setText(""); setReplyTo(null);
    haptic("light");
    if (top) window.setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }), 40);
  }

  async function likeComment(c: CommentRow) {
    if (!me) { needSignIn(); return; }
    const on = !c.likedByMe;
    if (on) haptic("light");
    setComments((list) => (list ?? []).map((x) => (x.id === c.id ? { ...x, likedByMe: on } : x)));
    const r = await api("/api/community/comment-like", { method: on ? "POST" : "DELETE", body: { commentId: c.id } });
    if (!r.ok) setComments((list) => (list ?? []).map((x) => (x.id === c.id ? { ...x, likedByMe: !on } : x)));
  }

  function startReply(c: CommentRow) {
    if (!me) { needSignIn(); return; }
    setReplyTo(c);
    inputRef.current?.focus();
  }

  const one = (c: CommentRow, reply: boolean) => (
    <div key={c.id} className={cx(s.cm, fresh === c.id && s.fresh)}>
      <button type="button" onClick={() => act.profile(c.author)} aria-label={c.author.name}>
        <Avatar person={c.author} size={reply ? "xs" : "sm"} />
      </button>
      <div>
        <div className={s.cmTop}><b translate="no">{c.mine ? "You" : c.author.name}</b><small>{timeAgo(c.createdAt)}</small></div>
        <p>{c.text}</p>
        <div className={s.cmActs}>
          <button type="button" className={cx(c.likedByMe && s.on)} onClick={() => likeComment(c)} aria-pressed={c.likedByMe}>
            <Heart size={16} weight={c.likedByMe ? "fill" : "regular"} />{c.likedByMe ? "Liked" : "Like"}
          </button>
          <button type="button" onClick={() => startReply(reply ? (comments ?? []).find((x) => x.id === c.parentId) ?? c : c)}>
            <ArrowBendUpLeft size={16} />Reply
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <section className={cx(s.view, s.detail)}>
      <div className={s.head}>
        <button type="button" className={s.ic} onClick={onBack} aria-label="Back"><CaretLeft size={20} weight="bold" /></button>
        <b>Post</b>
        <span className={s.ic} />
      </div>
      <div ref={scrollRef} className={cx(s.scroll, "no-scrollbar")}>
        <div className={s.inner}>
          <PostCard post={post} detail thoughtOpen={thoughtOpen} act={act} />
          <h3 className={s.h}>Comments</h3>
          {comments === null ? (
            failed ? (
              <div className={s.empty}>
                Comments could not load.
                <button type="button" className={s.retry} onClick={() => void load()}>Try again</button>
              </div>
            ) : <p className={s.nocm}>Loading</p>
          ) : threads.length === 0 ? (
            <p className={s.nocm}>Be the first to comment.</p>
          ) : (
            <div className={s.comments}>
              {threads.map(({ c, replies }) => (
                <div key={c.id}>
                  {one(c, false)}
                  {replies.length > 0 && (
                    <div className={s.replies} style={{ paddingLeft: 48 }}>
                      {replies.map((r) => one(r, true))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {replyTo && (
        <div className={s.replying}>
          <span translate="no">Replying to {replyTo.mine ? "yourself" : replyTo.author.name}</span>
          <button type="button" onClick={() => setReplyTo(null)}>Cancel</button>
        </div>
      )}
      <form className={cx(s.reply, "above-tabbar")} onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <Avatar person={me} size="sm" />
        <label className={s.replybox}>
          <input
            ref={inputRef}
            value={text}
            maxLength={COMMENT_MAX}
            onChange={(e) => setText(e.target.value.slice(0, COMMENT_MAX))}
            onFocus={() => { if (!me) { inputRef.current?.blur(); needSignIn(); } }}
            placeholder="Write a comment"
            autoComplete="off"
            enterKeyHint="send"
          />
        </label>
        <button type="submit" className={s.send} aria-label="Send" disabled={!text.trim() || busy}>
          <PaperPlaneTilt size={20} weight="fill" />
        </button>
      </form>
    </section>
  );
}
