import { Figtree, Newsreader, Tiro_Devanagari_Sanskrit } from "next/font/google";

/**
 * Home's type (design-preview/home2.css):
 * - Figtree for everything read and tapped (--font-figtree).
 * - Newsreader only for the words of scripture in Today's message (--font-newsreader).
 * - Tiro Devanagari Sanskrit for the Sanskrit line itself (--font-tiro).
 * Scoped to Home: add `homeFonts` to the screen's root class (and to anything
 * Home portals out of its tree), then use the variables in home.module.css.
 */
export const figtree = Figtree({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-figtree",
  display: "swap",
});

export const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

export const tiro = Tiro_Devanagari_Sanskrit({
  subsets: ["devanagari", "latin"],
  weight: "400",
  variable: "--font-tiro",
  display: "swap",
});

export const homeFonts = `${figtree.variable} ${newsreader.variable} ${tiro.variable}`;
