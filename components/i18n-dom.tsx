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
//  A language switch takes effect at once, everywhere: one observer watches
//  the whole document for the app's lifetime (mounted above the router, so the
//  onboarding, sign-in wall, offline screen, sheets and portals are covered as
//  well as the screens kept alive in the background), and on every switch the
//  whole document is walked again with the new dictionary. While a new
//  language's dictionary is still loading, the page stays in the language it
//  was in (never half one, half the other); English needs no dictionary and
//  is put back immediately.
//
//  Never translated: anything inside [translate="no"] or [data-no-i18n],
//  scripts, styles, form fields, code and SVG (chart glyphs).
// ============================================================================

import { useEffect } from "react";
import { useApp } from "./app-context";
import { translateText, type CompiledDict } from "@/lib/i18n/translate";
import { dictNow, loadDict } from "@/lib/i18n/load";
import { retranslate, type TextMemo } from "@/lib/i18n/dom-text";

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT", "CODE", "PRE"]);
const ATTRS = ["placeholder", "aria-label", "title"];

// What each node read in English, and what we last wrote into it.
const textMemo = new WeakMap<Text, NonNullable<TextMemo>>();
const touchedText = new Set<Text>();
const attrMemo = new WeakMap<Element, Map<string, NonNullable<TextMemo>>>();
const touchedEls = new Set<Element>();

/** The dictionary in force; null = English (nothing to translate). */
let active: CompiledDict | null = null;

function blocked(el: Element | null, attr = false): boolean {
  if (!el) return true;
  // a form field's text is the person's own; its placeholder and label are ours
  if (!attr && SKIP_TAGS.has(el.tagName)) return true;
  return !!el.closest('[translate="no"], [data-no-i18n], svg');
}

function trFor(el: Element | null, attr = false) {
  const d = active;
  if (!d || blocked(el, attr)) return null;
  return (s: string) => translateText(d, s);
}

function applyText(n: Text) {
  const memo = textMemo.get(n);
  // English with nothing of ours in the node: nothing to do (the cheap path)
  if (!active && !memo) return;
  const cur = n.nodeValue ?? "";
  const r = retranslate(cur, memo, trFor(n.parentElement));
  if (r.memo) { textMemo.set(n, r.memo); touchedText.add(n); }
  else { textMemo.delete(n); touchedText.delete(n); }
  if (r.value !== cur) n.nodeValue = r.value;
}

function applyAttr(el: Element, name: string) {
  const cur = el.getAttribute(name);
  if (cur == null) return;
  const memos = attrMemo.get(el);
  const memo = memos?.get(name);
  if (!active && !memo) return;
  const r = retranslate(cur, memo, trFor(el, true));
  if (r.memo) {
    if (memos) memos.set(name, r.memo);
    else attrMemo.set(el, new Map([[name, r.memo]]));
    touchedEls.add(el);
  } else if (memos) {
    memos.delete(name);
    if (!memos.size) { attrMemo.delete(el); touchedEls.delete(el); }
  }
  if (r.value !== cur) el.setAttribute(name, r.value);
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) { applyText(root as Text); return; }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let node: Node | null = root;
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) applyText(node as Text);
    else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element;
      for (const a of ATTRS) if (el.hasAttribute(a)) applyAttr(el, a);
    }
    node = tw.nextNode();
  }
}

function prune() {
  for (const n of touchedText) if (!n.isConnected) { textMemo.delete(n); touchedText.delete(n); }
  for (const el of touchedEls) if (!el.isConnected) { touchedEls.delete(el); attrMemo.delete(el); }
}

/** Read the whole document again with the dictionary in force (kept-alive screens and portals included). */
function rewalkAll() {
  prune();
  if (!active) {
    // back to English: only what we wrote needs its English back
    for (const n of [...touchedText]) applyText(n);
    for (const el of [...touchedEls]) for (const name of [...(attrMemo.get(el)?.keys() ?? [])]) applyAttr(el, name);
    return;
  }
  walk(document.body);
}

// The one observer, created on first mount and kept for the app's lifetime.
// Mutation callbacks run before the browser paints, so a freshly rendered
// screen never shows its English for a frame.
let observer: MutationObserver | null = null;
let pruneTimer: number | undefined;
let users = 0;

function startObserver() {
  if (observer) return;
  observer = new MutationObserver((records) => {
    // English with nothing of ours left on the page: nothing can need work
    if (!active && touchedText.size === 0 && touchedEls.size === 0) return;
    for (const r of records) {
      if (r.type === "characterData") applyText(r.target as Text);
      else if (r.type === "attributes" && r.attributeName) applyAttr(r.target as Element, r.attributeName);
      else r.addedNodes.forEach((n) => walk(n));
    }
  });
  observer.observe(document.body, {
    subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: ATTRS,
  });
  pruneTimer = window.setInterval(prune, 30000);
}

function stopObserver() {
  observer?.disconnect();
  observer = null;
  if (pruneTimer) window.clearInterval(pruneTimer);
  pruneTimer = undefined;
}

// Each switch gets a number; a dictionary that arrives after a later switch is ignored.
let switchSeq = 0;

function switchTo(dict: CompiledDict | null) {
  active = dict;
  // our own writes during the walk must not be read back as React's
  observer?.takeRecords();
  rewalkAll();
  observer?.takeRecords();
}

export function I18nDom() {
  const { uiLang } = useApp();

  useEffect(() => {
    users++;
    startObserver();
    return () => {
      if (--users === 0) stopObserver();
    };
  }, []);

  useEffect(() => {
    const seq = ++switchSeq;
    if (uiLang === "en") { switchTo(null); return; }
    const ready = dictNow(uiLang);
    if (ready) { switchTo(ready); return; }
    // a dictionary that fails to load leaves the interface in English
    loadDict(uiLang).then((d) => { if (seq === switchSeq) switchTo(d); });
  }, [uiLang]);

  return null;
}
