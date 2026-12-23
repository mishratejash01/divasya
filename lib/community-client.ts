"use client";

// ============================================================================
//  DIVASYA · Community: the browser side
//  Calls to /api/community/* with the person's session (Bearer, as the wallet
//  and referrals do), and photo upload: each photo is resized so its longest
//  side is at most 1600px, saved as WebP (JPEG where WebP is not available)
//  at about 0.8 quality, and uploaded straight to the public 'community'
//  bucket under the person's own folder. The post then carries the public
//  URLs, which the server checks belong to that folder.
// ============================================================================

import { supabaseBrowser } from "./supabase";
import { BUCKET, PHOTO_MAX_BYTES, PHOTO_MAX_SIDE } from "./community";

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

async function token(): Promise<string | null> {
  try {
    const { data } = await supabaseBrowser().auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

/** One call. Signed out, reads still work; writes answer 401 from the server. */
export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<ApiResult<T>> {
  const t = await token();
  try {
    const r = await fetch(path, {
      method: init?.method ?? "GET",
      headers: {
        ...(t ? { Authorization: `Bearer ${t}` } : {}),
        ...(init?.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
    const j = (await r.json().catch(() => ({}))) as T & { error?: string };
    if (!r.ok) return { ok: false, status: r.status, error: j.error ?? "unavailable" };
    return { ok: true, data: j };
  } catch {
    return { ok: false, status: 0, error: "offline" };
  }
}

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("not an image")); };
    img.src = url;
  });
}

const toBlob = (c: HTMLCanvasElement, type: string, q: number) =>
  new Promise<Blob | null>((resolve) => c.toBlob(resolve, type, q));

/** Resize to at most 1600px on the longest side and re-encode at about 0.8. */
export async function compressPhoto(file: Blob): Promise<{ blob: Blob; ext: "webp" | "jpg" }> {
  const img = await loadImage(file);
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#fff"; // a transparent PNG gets a white ground, not black
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  for (const q of [0.8, 0.7, 0.55]) {
    const webp = await toBlob(c, "image/webp", q);
    if (webp && webp.type === "image/webp" && webp.size <= PHOTO_MAX_BYTES) return { blob: webp, ext: "webp" };
    const jpg = await toBlob(c, "image/jpeg", q);
    if (jpg && jpg.size <= PHOTO_MAX_BYTES) return { blob: jpg, ext: "jpg" };
  }
  throw new Error("photo too large");
}

/** Upload one photo to community/<user id>/ and return its public URL. */
export async function uploadPhoto(userId: string, file: Blob): Promise<string> {
  const { blob, ext } = await compressPhoto(file);
  const rand = Math.random().toString(36).slice(2, 10);
  const path = `${userId}/${Date.now()}-${rand}.${ext}`;
  const sb = supabaseBrowser();
  const { error } = await sb.storage.from(BUCKET).upload(path, blob, {
    contentType: ext === "webp" ? "image/webp" : "image/jpeg",
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

// ── small things kept on the device ─────────────────────────────────────────

const AGREED = "divasya:community-agreed";
const HIDDEN = "divasya:community-hidden";

export function hasAgreed(): boolean {
  try { return localStorage.getItem(AGREED) === "1"; } catch { return false; }
}
export function setAgreed() {
  try { localStorage.setItem(AGREED, "1"); } catch { /* the sheet simply shows again */ }
}

/** Posts this person chose to hide, on this device. */
export function readHidden(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(HIDDEN) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(-500) : [];
  } catch {
    return [];
  }
}
export function writeHidden(ids: string[]) {
  try { localStorage.setItem(HIDDEN, JSON.stringify(ids.slice(-500))); } catch { /* session only */ }
}
