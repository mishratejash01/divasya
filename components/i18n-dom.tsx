"use client";

// ============================================================================
//  DIVASYA · Interface translator
//
//  Tamil, Telugu, Kannada, Bengali and Marathi get every screen's fixed text
//  without each of ~30 screens being rewritten: this watches the rendered page
//  and swaps each English text node (and placeholder / aria-label / title) for
//  its dictionary entry, keeping what React rendered as the source of truth.
//
//  Why this is safe with React: only a text node's value is changed, never the
//  node itself (React keeps its references intact; the failure mode of browser
//  page-translators is replacing nodes). When React later writes new English
//  into a node, the observer sees it and translates the new value; when the
//  language goes back to English every node gets its English back.
//
//  Hindi: the existing screens carry their own hand-written Hindi, so in Hindi
//  this translates only inside the screens and pieces added in the Dec 2026
//  wave (marked data-i18n-new), and leaves everything else exactly as it was.
//
//  Never translated: anything inside [translate="no"] or [data-no-i18n],
//  scripts, styles, form fields, code and SVG (chart glyphs).
// ============================================================================

import { useEffect } from "react";
import { useApp } from "./app-context";
import { translateText, type CompiledDict } from "@/lib/i18n/translate";
import { dictNow, loadDict } from "@/lib/i18n/load";

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT", "CODE", "PRE"]);
const ATTRS = ["placeholder", "aria-label", "title"];

// What each node read in English, and what we last wrote into it.
const srcText = new WeakMap<Text, string>();
const outText = new WeakMap<Text, string>();
const touchedText = new Set<Text>();
const srcAttr = new WeakMap<Element, Map<string, string>>();
const outAttr = new WeakMap<Element, Map<string, string>>();
const touchedEls = new Set<Element>();

type Mode = { dict: CompiledDict | null; scoped: boolean };

function blocked(el: Element | null, scoped: boolean, attr = false): boolean {
  if (!el) return true;
  // a form field's text is the person's own; its placeholder and label are ours
  if (!attr && SKIP_TAGS.has(el.tagName)) return true;
  if (el.closest('[translate="no"], [data-no-i18n], svg')) return true;
  if (scoped && !el.closest("[data-i18n-new]")) return true;
  return false;
}

function forgetText(n: Text) {
  srcText.delete(n); outText.delete(n); touchedText.delete(n);
}

function applyText(n: Text, m: Mode) {
  const cur = n.nodeValue ?? "";
  const last = outText.get(n);
  const ours = last !== undefined && cur === last;
  const src = ours ? srcText.get(n) ?? cur : cur;
  const tr = m.dict && !blocked(n.parentElement, m.scoped) ? translateText(m.dict, src) : null;
  if (tr == null) {
    if (ours && cur !== src) n.nodeValue = src;   // put the English back
    forgetText(n);
    return;
  }
  srcText.set(n, src); outText.set(n, tr); touchedText.add(n);
  if (cur !== tr) n.nodeValue = tr;
}

function applyAttr(el: Element, name: string, m: Mode) {
  const cur = el.getAttribute(name);
  if (cur == null) return;
  const outs = outAttr.get(el);
  const srcs = srcAttr.get(el);
  const ours = outs?.get(name) === cur;
  const src = ours ? srcs?.get(name) ?? cur : cur;
  const tr = m.dict && !blocked(el, m.scoped, true) ? translateText(m.dict, src) : null;
  if (tr == null) {
    if (ours && cur !== src) el.setAttribute(name, src);
    outs?.delete(name); srcs?.delete(name);
    return;
  }
  if (!srcAttr.has(el)) srcAttr.set(el, new Map());
  if (!outAttr.has(el)) outAttr.set(el, new Map());
  srcAttr.get(el)!.set(name, src);
  outAttr.get(el)!.set(name, tr);
  touchedEls.add(el);
  if (cur !== tr) el.setAttribute(name, tr);
}

function walk(root: Node, m: Mode) {
  if (root.nodeType === Node.TEXT_NODE) { applyText(root as Text, m); return; }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let node: Node | null = root;
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) applyText(node as Text, m);
    else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element;
      for (const a of ATTRS) if (el.hasAttribute(a)) applyAttr(el, a, m);
    }
    node = tw.nextNode();
  }
}

/** Put English back everywhere we wrote, and drop references to detached nodes. */
function restoreAll() {
  for (const n of touchedText) {
    const last = outText.get(n), src = srcText.get(n);
    if (n.isConnected && last !== undefined && src !== undefined && n.nodeValue === last) n.nodeValue = src;
    forgetText(n);
  }
  for (const el of touchedEls) {
    const outs = outAttr.get(el), srcs = srcAttr.get(el);
    outs?.forEach((v, k) => { if (el.getAttribute(k) === v) el.setAttribute(k, srcs?.get(k) ?? v); });
    outAttr.delete(el); srcAttr.delete(el);
  }
  touchedEls.clear();
}

function prune() {
  for (const n of touchedText) if (!n.isConnected) forgetText(n);
  for (const el of touchedEls) if (!el.isConnected) { touchedEls.delete(el); outAttr.delete(el); srcAttr.delete(el); }
}

export function I18nDom() {
  const { uiLang } = useApp();

  useEffect(() => {
    if (uiLang === "en") { restoreAll(); return; }
    let cancelled = false;
    let obs: MutationObserver | null = null;
    let pruneTimer: number | undefined;

    const start = (dict: CompiledDict) => {
      if (cancelled) return;
      // Every language, Hindi included, translates the whole page: text that is
      // already Hindi has no English entry, so it is left exactly as it is.
      const m: Mode = { dict, scoped: false };
      walk(document.body, m);
      // Mutation callbacks run before the browser paints, so a freshly
      // rendered screen never shows its English for a frame.
      obs = new MutationObserver((records) => {
        for (const r of records) {
          if (r.type === "characterData") applyText(r.target as Text, m);
          else if (r.type === "attributes" && r.attributeName) applyAttr(r.target as Element, r.attributeName, m);
          else r.addedNodes.forEach((n) => walk(n, m));
        }
      });
      obs.observe(document.body, {
        subtree: true, childList: true, characterData: true,
        attributes: true, attributeFilter: ATTRS,
      });
      pruneTimer = window.setInterval(prune, 30000);
    };

    const ready = dictNow(uiLang);
    if (ready) start(ready);
    // a dictionary that fails to load leaves the interface in English
    else loadDict(uiLang).then((d) => { if (d) start(d); else restoreAll(); });

    return () => {
      cancelled = true;
      obs?.disconnect();
      if (pruneTimer) window.clearInterval(pruneTimer);
    };
  }, [uiLang]);

  return null;
}
