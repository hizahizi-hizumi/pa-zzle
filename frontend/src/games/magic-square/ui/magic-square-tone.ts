export const magicSquareTone = {
  clearGlint: "rgba(236,186,92,0.6)",
  /** play-done のままでは、選んだ列の面と背景の濃い側の上で、合った合計の数が読めない。 */
  matchedSum: "color-mix(in oklab, transparent 15%, var(--play-line-color))",
} as const;
