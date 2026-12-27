export const slidePuzzleToneClassNames = {
  /** ばらばらの間は、散らばった線が数字より先に目に入らないよう、タイルの白へ近づける。 */
  scatteredRing:
    "stroke-[color-mix(in_oklab,var(--play-own-color)_42%,var(--play-touch))]",
  closedRing: "stroke-play-own",
} as const;
