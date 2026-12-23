// Community: the pure rules both the API and the screen rely on. Text limits,
// topics, the four-photo cap, which photo URLs a post may carry, reports and
// the three-person threshold, and the "Liked by" line that never shows a number.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  COMMENT_MAX, MAX_PHOTOS, POST_MAX, REPORT_HIDE_AT, THOUGHT_MAX,
  cleanText, cleanThought, deityArt, displayName, isOwnPhoto, likedLine, photoPrefix, photoRoom,
  shareText, shouldHide, timeAgo, validateComment, validatePost, validateReport,
} from "@/lib/community";

const SB = "https://abc.supabase.co";
const ME = "11111111-2222-4333-8444-555555555555";
const OTHER = "99999999-2222-4333-8444-555555555555";
const photo = (name: string, who = ME) => `${photoPrefix(SB, who)}${name}`;

test("photo URLs: only files directly in the poster's own folder", () => {
  assert.ok(isOwnPhoto(photo("1700000000-ab12.webp"), SB, ME));
  assert.ok(isOwnPhoto(photo("a.jpg"), SB, ME));
  assert.ok(!isOwnPhoto(photo("a.webp", OTHER), SB, ME), "someone else's folder");
  assert.ok(!isOwnPhoto(photo("sub/a.webp"), SB, ME), "no sub folders");
  assert.ok(!isOwnPhoto(photo("../x/a.webp"), SB, ME));
  assert.ok(!isOwnPhoto(photo("a.gif"), SB, ME), "images we make are webp or jpeg");
  assert.ok(!isOwnPhoto(`https://evil.example/storage/v1/object/public/community/${ME}/a.webp`, SB, ME));
  assert.ok(!isOwnPhoto(`${SB}/storage/v1/object/public/reports/${ME}/a.webp`, SB, ME), "another bucket");
  assert.ok(!isOwnPhoto(42, SB, ME));
  assert.equal(photoPrefix(`${SB}/`, ME), photoPrefix(SB, ME), "a trailing slash on the URL changes nothing");
});

test("post: text or a photo, a known topic, at most four photos", () => {
  const ok = validatePost({ text: "  Lit the first diya  ", topic: "prayer" }, SB, ME);
  assert.deepEqual(ok, { ok: true, value: { text: "Lit the first diya", topic: "prayer", images: [] } });
  assert.deepEqual(validatePost({ images: [photo("a.webp")] }, SB, ME),
    { ok: true, value: { text: "", topic: "thought", images: [photo("a.webp")] } }, "topic defaults to thought");
  assert.deepEqual(validatePost({ text: "   " }, SB, ME), { ok: false, error: "empty" });
  assert.deepEqual(validatePost({ text: "x", topic: "politics" }, SB, ME), { ok: false, error: "bad_topic" });
  assert.deepEqual(validatePost({ text: "x".repeat(POST_MAX + 1) }, SB, ME), { ok: false, error: "text_too_long" });
  assert.equal(validatePost({ text: "x".repeat(POST_MAX) }, SB, ME).ok, true);
  const five = Array.from({ length: MAX_PHOTOS + 1 }, (_, i) => photo(`${i}.webp`));
  assert.deepEqual(validatePost({ text: "x", images: five }, SB, ME), { ok: false, error: "too_many_images" });
  assert.equal(validatePost({ text: "x", images: five.slice(0, 4) }, SB, ME).ok, true);
  assert.deepEqual(validatePost({ text: "x", images: [photo("a.webp", OTHER)] }, SB, ME), { ok: false, error: "bad_images" });
  assert.deepEqual(validatePost({ text: "x", images: "a.webp" }, SB, ME), { ok: false, error: "bad_images" });
  assert.deepEqual(validatePost(null, SB, ME), { ok: false, error: "empty" });
});

test("photo room: four at most", () => {
  assert.equal(photoRoom(0), 4);
  assert.equal(photoRoom(3), 1);
  assert.equal(photoRoom(4), 0);
  assert.equal(photoRoom(9), 0);
});

test("comment: not empty, at most 1000 characters, a valid parent or none", () => {
  const post = OTHER;
  assert.deepEqual(validateComment({ postId: post, text: " Jai Shri Ram " }), { ok: true, value: { postId: post, text: "Jai Shri Ram", parentId: null } });
  assert.deepEqual(validateComment({ postId: post, text: "" }), { ok: false, error: "empty" });
  assert.deepEqual(validateComment({ postId: "nope", text: "x" }), { ok: false, error: "bad_post" });
  assert.deepEqual(validateComment({ postId: post, text: "x".repeat(COMMENT_MAX + 1) }), { ok: false, error: "text_too_long" });
  assert.deepEqual(validateComment({ postId: post, text: "x", parentId: "bad" }), { ok: false, error: "bad_parent" });
  assert.equal(validateComment({ postId: post, text: "x", parentId: ME }).ok, true);
});

test("text is cleaned: control characters gone, blank lines folded", () => {
  assert.equal(cleanText("a\u0000b\r\n\r\n\r\n\r\nc"), "ab\n\nc");
  assert.equal(cleanText(5), "");
});

test("repost thought: one line, at most 120 characters, empty means none", () => {
  assert.equal(cleanThought(undefined), null);
  assert.equal(cleanThought("   "), null);
  assert.equal(cleanThought("Take me\nwith you"), "Take me with you");
  assert.equal(cleanThought("x".repeat(THOUGHT_MAX)), "x".repeat(THOUGHT_MAX));
  assert.equal(cleanThought("x".repeat(THOUGHT_MAX + 1)), false);
});

test("report: exactly one target and a known reason", () => {
  assert.deepEqual(validateReport({ postId: OTHER, reason: "spam" }),
    { ok: true, value: { postId: OTHER, commentId: null, reason: "spam", note: null } });
  assert.deepEqual(validateReport({ commentId: OTHER, reason: "other", note: " rude " }),
    { ok: true, value: { postId: null, commentId: OTHER, reason: "other", note: "rude" } });
  assert.deepEqual(validateReport({ postId: OTHER, commentId: ME, reason: "spam" }), { ok: false, error: "bad_target" });
  assert.deepEqual(validateReport({ reason: "spam" }), { ok: false, error: "bad_target" });
  assert.deepEqual(validateReport({ postId: OTHER, reason: "boring" }), { ok: false, error: "bad_reason" });
  assert.deepEqual(validateReport({ postId: OTHER, reason: "other", note: "x".repeat(501) }), { ok: false, error: "note_too_long" });
});

test("reports: three different people hide a post, one person many times does not", () => {
  assert.equal(REPORT_HIDE_AT, 3);
  assert.equal(shouldHide(["a", "b"]), false);
  assert.equal(shouldHide(["a", "a", "a", "a"]), false);
  assert.equal(shouldHide(["a", "b", "c"]), true);
  assert.equal(shouldHide(["a", "b", "a", "c"]), true);
});

test("liked line: words only, never a number", () => {
  assert.equal(likedLine({ likedByMe: false, likedBy: null, hasMoreLikes: false }), "");
  assert.equal(likedLine({ likedByMe: true, likedBy: null, hasMoreLikes: false }), "Liked by you");
  assert.equal(likedLine({ likedByMe: true, likedBy: "Meera", hasMoreLikes: false }), "Liked by you and others");
  assert.equal(likedLine({ likedByMe: false, likedBy: "Meera", hasMoreLikes: true }), "Liked by Meera and others");
  assert.equal(likedLine({ likedByMe: false, likedBy: "Meera", hasMoreLikes: false }), "Liked by Meera");
  for (const l of [true, false]) for (const m of [true, false]) {
    assert.doesNotMatch(likedLine({ likedByMe: l, likedBy: "Meera", hasMoreLikes: m }), /\d/);
  }
});

test("names: first name only, never an email or phone", () => {
  assert.equal(displayName("Meera Sharma"), "Meera");
  assert.equal(displayName("  "), "Devotee");
  assert.equal(displayName(null), "Devotee");
  assert.equal(displayName("meera@example.com"), "Devotee");
  assert.equal(displayName("9876543210"), "Devotee");
});

test("time in words", () => {
  const now = Date.parse("2026-12-23T12:00:00Z");
  assert.equal(timeAgo("2026-12-23T11:59:30Z", now), "Just now");
  assert.equal(timeAgo("2026-12-23T11:59:00Z", now), "1 minute ago");
  assert.equal(timeAgo("2026-12-23T10:00:00Z", now), "2 hours ago");
  assert.equal(timeAgo("2026-12-22T10:00:00Z", now), "Yesterday");
  assert.equal(timeAgo("2026-12-20T10:00:00Z", now), "3 days ago");
  assert.equal(timeAgo("2026-03-12T10:00:00Z", now), "12 March");
  assert.equal(timeAgo("not a date", now), "");
});

test("share text carries the post and its link", () => {
  const id = OTHER;
  assert.equal(shareText({ id, text: "Morning aarti" }), `Morning aarti\n\nhttps://divasya-seven.vercel.app/?post=${id}`);
  assert.match(shareText({ id, text: "" }), /^A moment from the Divasya community\n\nhttps:/);
});

test("deity avatars: known art, anything else falls back to Ganesha", () => {
  assert.equal(deityArt("shiva").src, "/spot/deity-shiva.webp");
  assert.equal(deityArt("harekrishna").src, "/spot/deity-krishna.webp");
  assert.equal(deityArt("../../etc").src, "/spot/deity-ganesha.webp");
  assert.equal(deityArt(null).src, "/spot/deity-ganesha.webp");
});
