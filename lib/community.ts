// ============================================================================
//  DIVASYA · Community: the rules both sides share
//
//  Pure helpers with no browser or server imports, so the API routes, the
//  screen and tests/community.test.ts all use the very same limits: text
//  lengths, topics, the four-photo cap, which photo URLs are allowed, the
//  report reasons and threshold, and the "Liked by" line. No counts anywhere:
//  likes and reposts are always told in words.
// ============================================================================

export const POST_MAX = 2000;
export const COMMENT_MAX = 1000;
export const THOUGHT_MAX = 120;
export const NOTE_MAX = 500;
export const MAX_PHOTOS = 4;
export const POSTS_PER_DAY = 10;
export const COMMENTS_PER_DAY = 60;
/** Distinct people reporting a post (or comment) before it is hidden. */
export const REPORT_HIDE_AT = 3;
export const FEED_PAGE = 20;
/** Photos are resized so the longest side is at most this, before upload. */
export const PHOTO_MAX_SIDE = 1600;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const BUCKET = "community";
export const SHARE_ORIGIN = "https://divasya-seven.vercel.app";

export type Topic = "thought" | "prayer" | "darshan" | "festival";
export type Filter = "all" | "photos" | Topic;

export const TOPICS: { id: Topic; label: string }[] = [
  { id: "thought", label: "Thought" },
  { id: "prayer", label: "Prayer" },
  { id: "darshan", label: "Darshan" },
  { id: "festival", label: "Festival" },
];

export const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "photos", label: "Photos" },
  { id: "thought", label: "Thoughts" },
  { id: "prayer", label: "Prayers" },
  { id: "darshan", label: "Darshan" },
  { id: "festival", label: "Festivals" },
];

export type ReportReason = "not_respectful" | "spam" | "not_devotional" | "other";
export const REASONS: { id: ReportReason; label: string }[] = [
  { id: "not_respectful", label: "Not respectful" },
  { id: "spam", label: "Spam" },
  { id: "not_devotional", label: "Not devotional" },
  { id: "other", label: "Something else" },
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isId = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
export const isTopic = (v: unknown): v is Topic => TOPICS.some((t) => t.id === v);
export const isFilter = (v: unknown): v is Filter => FILTERS.some((f) => f.id === v);
export const isReason = (v: unknown): v is ReportReason => REASONS.some((r) => r.id === v);

// ── shapes the API returns ──────────────────────────────────────────────────

export type Person = { id: string; name: string; deity: string };

export type FeedPost = {
  id: string;
  author: Person;
  text: string;
  topic: Topic;
  images: string[];
  createdAt: string;
  likedByMe: boolean;
  repostedByMe: boolean;
  /** first name of one other person who liked it, or null */
  likedBy: string | null;
  /** someone besides likedBy (and the viewer) liked it too */
  hasMoreLikes: boolean;
  /** the first comment, for the peek under the post in the feed */
  firstComment: { name: string; text: string } | null;
  hasMoreComments: boolean;
  mine: boolean;
};

export type FeedItem = {
  /** post id, or "r:<user>:<post>" for a repost */
  key: string;
  at: string;
  post: FeedPost;
  repost: { by: Person; thought: string | null } | null;
};

export type FeedPage = { items: FeedItem[]; next: string | null };

export type CommentRow = {
  id: string;
  parentId: string | null;
  author: Person;
  text: string;
  createdAt: string;
  likedByMe: boolean;
  mine: boolean;
};

export type ProfilePage = {
  person: Person;
  posts: FeedPost[];
  reposts: { post: FeedPost; thought: string | null; at: string }[];
};

// ── validation ──────────────────────────────────────────────────────────────

/** Trim, fold runs of blank lines, and drop control characters. */
export function cleanText(v: unknown): string {
  if (typeof v !== "string") return "";
  return v
    .replace(/\r\n?/g, "\n")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** The public URL prefix every photo of this user must start with. */
export function photoPrefix(supabaseUrl: string, userId: string): string {
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${BUCKET}/${userId}/`;
}

/** A photo URL is allowed only if it is a file directly in the user's own folder. */
export function isOwnPhoto(url: unknown, supabaseUrl: string, userId: string): url is string {
  if (typeof url !== "string" || url.length > 500) return false;
  const prefix = photoPrefix(supabaseUrl, userId);
  if (!url.startsWith(prefix)) return false;
  return /^[A-Za-z0-9._-]{1,120}\.(jpe?g|png|webp)$/i.test(url.slice(prefix.length));
}

export type PostInput = { text: string; topic: Topic; images: string[] };

export function validatePost(
  body: unknown, supabaseUrl: string, userId: string,
): { ok: true; value: PostInput } | { ok: false; error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  const text = cleanText(b.text);
  if (text.length > POST_MAX) return { ok: false, error: "text_too_long" };
  const topic = b.topic ?? "thought";
  if (!isTopic(topic)) return { ok: false, error: "bad_topic" };
  const raw = b.images ?? [];
  if (!Array.isArray(raw)) return { ok: false, error: "bad_images" };
  if (raw.length > MAX_PHOTOS) return { ok: false, error: "too_many_images" };
  if (!raw.every((u) => isOwnPhoto(u, supabaseUrl, userId))) return { ok: false, error: "bad_images" };
  const images = Array.from(new Set(raw as string[]));
  if (!text && images.length === 0) return { ok: false, error: "empty" };
  return { ok: true, value: { text, topic, images } };
}

export function validateComment(body: unknown):
  { ok: true; value: { postId: string; text: string; parentId: string | null } } | { ok: false; error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  if (!isId(b.postId)) return { ok: false, error: "bad_post" };
  const text = cleanText(b.text);
  if (!text) return { ok: false, error: "empty" };
  if (text.length > COMMENT_MAX) return { ok: false, error: "text_too_long" };
  const parentId = b.parentId == null ? null : b.parentId;
  if (parentId !== null && !isId(parentId)) return { ok: false, error: "bad_parent" };
  return { ok: true, value: { postId: b.postId, text, parentId } };
}

/** A repost thought: one line, at most 120 characters, or null. */
export function cleanThought(v: unknown): string | null | false {
  if (v == null) return null;
  const t = cleanText(v).replace(/\s+/g, " ");
  if (!t) return null;
  return t.length > THOUGHT_MAX ? false : t;
}

export function validateReport(body: unknown):
  { ok: true; value: { postId: string | null; commentId: string | null; reason: ReportReason; note: string | null } } | { ok: false; error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  const postId = isId(b.postId) ? b.postId : null;
  const commentId = isId(b.commentId) ? b.commentId : null;
  if ((postId === null) === (commentId === null)) return { ok: false, error: "bad_target" };
  if (!isReason(b.reason)) return { ok: false, error: "bad_reason" };
  const note = cleanText(b.note);
  if (note.length > NOTE_MAX) return { ok: false, error: "note_too_long" };
  return { ok: true, value: { postId, commentId, reason: b.reason, note: note || null } };
}

/** The same rule the database trigger applies: hidden once enough different people report. */
export function shouldHide(reporterIds: string[]): boolean {
  return new Set(reporterIds).size >= REPORT_HIDE_AT;
}

/** How many more photos fit, given those already picked. */
export const photoRoom = (picked: number) => Math.max(0, MAX_PHOTOS - picked);

// ── display ─────────────────────────────────────────────────────────────────

/** First name only; an email or phone typed as a name is never shown. */
export function displayName(name: string | null | undefined): string {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  if (!first || first.includes("@") || /\d{3,}/.test(first)) return "Devotee";
  return first.slice(0, 24);
}

/** "Liked by you", "Liked by you and others", "Liked by Meera and others", "Liked by Meera", or "". */
export function likedLine(p: { likedByMe: boolean; likedBy: string | null; hasMoreLikes: boolean }): string {
  if (p.likedByMe) return p.likedBy ? "Liked by you and others" : "Liked by you";
  if (!p.likedBy) return "";
  return p.hasMoreLikes ? `Liked by ${p.likedBy} and others` : `Liked by ${p.likedBy}`;
}

/** "Just now", "5 minutes ago", "2 hours ago", "Yesterday", "3 days ago", "12 March". */
export function timeAgo(iso: string, now = Date.now()): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const s = Math.max(0, Math.floor((now - t) / 1000));
  if (s < 60) return "Just now";
  const m = Math.floor(s / 60);
  if (m < 60) return m === 1 ? "1 minute ago" : `${m} minutes ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return h === 1 ? "1 hour ago" : `${h} hours ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return "Yesterday";
  if (d < 7) return `${d} days ago`;
  return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
}

export const shareLink = (postId: string) => `${SHARE_ORIGIN}/?post=${encodeURIComponent(postId)}`;

export function shareText(p: { id: string; text: string }): string {
  const body = p.text.trim() ? p.text.trim() : "A moment from the Divasya community";
  return `${body}\n\n${shareLink(p.id)}`;
}

/** The deity art for an avatar; unknown ids fall back to Ganesha. */
const DEITY_ART = new Set(["durga", "ganesha", "hanuman", "kartikeya", "krishna", "lakshmi", "radhakrishna", "ram", "saraswati", "shani", "shiva", "surya", "vishnu"]);
const TINTS: Record<string, string> = {
  ganesha: "#FFF1DC", krishna: "#E8F1FB", shiva: "#ECEAF8", lakshmi: "#FDECEF", durga: "#FDEBE3",
  hanuman: "#FFF0E0", saraswati: "#EEF6EC", ram: "#FFF5DA", radhakrishna: "#F3EAF8", vishnu: "#E6F2F6",
  surya: "#FFF3D6", shani: "#ECEEF2", kartikeya: "#FDEDE4",
};
export function deityArt(id: string | null | undefined): { src: string; tint: string } {
  const k = id === "harekrishna" ? "krishna" : id && DEITY_ART.has(id) ? id : "ganesha";
  return { src: `/spot/deity-${k}.webp`, tint: TINTS[k] ?? "#FFF1DC" };
}
