import { Cormorant_Garamond } from "next/font/google";

/**
 * Editorial serif for reading screens (Spiritual Library, Soul Journal).
 * Exposed as the CSS variable --font-cormorant: add `serif.variable` to a
 * screen's root class, then use `var(--font-cormorant)` in its CSS module.
 */
export const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});
