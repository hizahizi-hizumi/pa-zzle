import { playPartStyles } from "@/components/play-part-styles";

export const tsumeShogiBoardSurfaceColor = "#deba80";

export const tsumeShogiToneClassNames = {
  boardSurface: `rounded-lg ${playPartStyles.board}`,
  boardLine: "fill-none stroke-play-line",
  boardStar: "fill-play-line",
  boardLettering: "text-play-given",
  howToPlayOperatedFrame: "border-[#111111]/80",
  figureMark: "fill-play-given stroke-play-given",
  handCount: playPartStyles.given,
  pieceFace: "fill-[#fbf0d2] stroke-play-line",
  ink: "fill-play-given",
  vermilion: "fill-[#a3341f]",
  liftedPieceShadow:
    "drop-shadow-[0_6px_5px_color-mix(in_oklab,transparent_65%,var(--play-own-color))]",
  squareSelected: playPartStyles.selectedFace,
  squarePromotionTarget:
    "bg-[color-mix(in_oklab,var(--play-board)_70%,var(--play-own-color))]",
  squareLastMove: playPartStyles.relatedFace,
  squareRefutation: playPartStyles.wrongFace,
  squareRejected: playPartStyles.wrongFace,
  handSelected: playPartStyles.selectedFace,
  handRejected: playPartStyles.wrongFace,
  handHover: "not-aria-disabled:not-aria-pressed:hover:bg-play-related",
  /** 盤の外の背景に直に書くので、play-wrong より暗くして、字と背景のコントラスト比を 4.5 以上に保つ。 */
  refutationText: "text-[color-mix(in_oklab,var(--play-wrong)_70%,black)]",
  /** 明暗のある盤と駒の上でもフォーカスを見分けられるようにする。 */
  focusRing:
    "focus-visible:outline-[#1a1410] focus-visible:shadow-[0_0_0_2px_rgb(255_248_232)]",
  promotionOption: playPartStyles.touch,
  clearGlow:
    "bg-[radial-gradient(circle_at_45%_40%,rgb(255_246_214/0.75),rgb(255_236_180/0)_80%)]",
  matedPieceTilt: "-rotate-[9deg]",
} as const;
