// ============================================================================
//  DIVASYA · What one translated piece of text should read now (pure)
//
//  The DOM translator (components/i18n-dom.tsx) remembers, for every text node
//  and attribute it has written, the English it replaced (src) and what it
//  wrote (out). When the language changes, or React writes into the node,
//  retranslate() decides the node's next value from three facts:
//
//    · cur  — what the node reads right now
//    · memo — what we last wrote there, and the English under it (if any)
//    · tr   — the current language's translator, or null for English
//
//  If the node still shows what we wrote, its English is the remembered src
//  (so Tamil → Telugu translates the English again, never the Tamil); if
//  anything else wrote into it since (React), what it reads now is the new
//  English. Switching to English puts the remembered English back.
// ============================================================================

export type TextMemo = { src: string; out: string } | undefined;
export type Translator = ((text: string) => string | null) | null;

export function retranslate(cur: string, memo: TextMemo, tr: Translator): { value: string; memo: TextMemo } {
  const ours = memo !== undefined && cur === memo.out;
  const src = ours ? memo.src : cur;
  const t = tr ? tr(src) : null;
  if (t == null) return { value: src, memo: undefined };
  return { value: t, memo: { src, out: t } };
}
