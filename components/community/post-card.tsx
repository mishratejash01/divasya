"use client";
/* eslint-disable @next/next/no-img-element */

// One Community post as the feed and the detail page show it: who and when,
// the text, one to four photos, "Liked by ..." in words, Like, Comment,
// Repost (with the one-line thought bubble right after) and WhatsApp share.

import { useEffect, useRef, useState } from "react";
import { ChatCircle, DotsThree, Heart, Repeat, X } from "@phosphor-icons/react";
import { deityArt, likedLine, THOUGHT_MAX, timeAgo, TOPICS, type FeedPost, type Person } from "@/lib/community";
import { cx } from "../ui";
import s from "../screens/community.module.css";

export function Avatar({ person, size, deity }: { person?: Person | null; size?: "sm" | "xs" | "tiny" | "big"; deity?: string }) {
  const art = deityArt(deity ?? person?.deity);
  return (
    <i className={cx(s.av, size && s[size])} style={{ ["--tint" as string]: art.tint }}>
      <img src={art.src} alt="" />
    </i>
  );
}

export function PhotoGrid({ images, onOpen }: { images: string[]; onOpen: (i: number) => void }) {
  const list = images.slice(0, 4);
  if (!list.length) return null;
  const n = list.length as 1 | 2 | 3 | 4;
  return (
    <div className={cx(s.ph, s[`n${n}`])}>
      {list.map((src, i) => (
        <button key={src + i} type="button" onClick={() => onOpen(i)} aria-label="Open photo">
          <img src={src} alt="" loading="lazy" decoding="async" />
        </button>
      ))}
    </div>
  );
}

export function RepostHead({ by, thought, isMe, onProfile }: { by: Person; thought: string | null; isMe: boolean; onProfile: () => void }) {
  return (
    <div className={s.rphead}>
      {thought && <span className={s.note}>{thought}</span>}
      <button type="button" className={s.rprow} onClick={onProfile}>
        <Avatar person={by} size="tiny" />
        <Repeat size={14} weight="bold" />
        <span translate="no">{isMe ? "You reposted" : `${by.name} reposted`}</span>
      </button>
    </div>
  );
}

export type CardActions = {
  like: (p: FeedPost) => void;
  comment: (p: FeedPost, focus: boolean) => void;
  repost: (p: FeedPost) => void;
  addThought: (p: FeedPost, thought: string) => void;
  skipThought: () => void;
  share: (p: FeedPost) => void;
  menu: (p: FeedPost) => void;
  profile: (person: Person) => void;
  photos: (images: string[], index: number) => void;
};

export function PostCard({ post, detail, thoughtOpen, act }: {
  post: FeedPost;
  detail?: boolean;
  /** the "Add a thought" bubble shows under this post */
  thoughtOpen: boolean;
  act: CardActions;
}) {
  const topic = TOPICS.find((t) => t.id === post.topic);
  const line = likedLine(post);
  const [thought, setThought] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!thoughtOpen) { setThought(""); return; }
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [thoughtOpen]);

  return (
    <article className={s.card}>
      <div className={s.by}>
        <button type="button" onClick={() => act.profile(post.author)} aria-label={post.author.name}>
          <Avatar person={post.author} />
        </button>
        <span>
          <button type="button" className={s.name} onClick={() => act.profile(post.author)} translate="no">
            {post.mine ? "You" : post.author.name}
          </button>
          <small>{timeAgo(post.createdAt)}{topic ? `, ${topic.label}` : ""}</small>
        </span>
        <button type="button" className={s.ic} onClick={() => act.menu(post)} aria-label="More">
          <DotsThree size={22} weight="bold" />
        </button>
      </div>

      {post.text && <p className={cx(s.text, detail && s.big)}>{post.text}</p>}
      <PhotoGrid images={post.images} onOpen={(i) => act.photos(post.images, i)} />

      {line && (
        <p className={s.whoLine} translate="no">
          <Heart size={16} weight="fill" />{line}
        </p>
      )}

      <div className={s.acts}>
        <button type="button" className={cx(s.act, post.likedByMe && s.liked)} onClick={() => act.like(post)} aria-pressed={post.likedByMe}>
          <Heart size={22} weight={post.likedByMe ? "fill" : "regular"} />
          <span>{post.likedByMe ? "Liked" : "Like"}</span>
        </button>
        <button type="button" className={s.act} onClick={() => act.comment(post, true)}>
          <ChatCircle size={22} />
          <span>Comment</span>
        </button>
        <button
          type="button"
          className={cx(s.act, s.rp, post.repostedByMe && s.on)}
          onClick={() => act.repost(post)}
          aria-label={post.repostedByMe ? "Undo repost" : "Repost"}
          aria-pressed={post.repostedByMe}
        >
          <Repeat size={22} weight={post.repostedByMe ? "bold" : "regular"} />
        </button>
        <button type="button" className={cx(s.act, s.share)} onClick={() => act.share(post)}>
          <img src="/brand/whatsapp.svg" alt="" />
          <span>Share</span>
        </button>
      </div>

      {thoughtOpen && (
        <form
          className={s.thought}
          onSubmit={(e) => { e.preventDefault(); act.addThought(post, thought); }}
        >
          <input
            ref={inputRef}
            value={thought}
            onChange={(e) => setThought(e.target.value.slice(0, THOUGHT_MAX))}
            maxLength={THOUGHT_MAX}
            placeholder="Add a thought"
            autoComplete="off"
            enterKeyHint="done"
          />
          <button type="submit">Add</button>
          <button type="button" className={s.x} onClick={act.skipThought} aria-label="Skip"><X size={16} weight="bold" /></button>
        </form>
      )}

      {!detail && post.firstComment && (
        <button type="button" className={s.peek} onClick={() => act.comment(post, false)}>
          <b translate="no">{post.firstComment.name}</b> {post.firstComment.text}
          {post.hasMoreComments && <><br /><u>View all comments</u></>}
        </button>
      )}
    </article>
  );
}
