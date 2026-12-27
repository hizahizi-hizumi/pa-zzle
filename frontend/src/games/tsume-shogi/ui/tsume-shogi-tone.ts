import { playPartStyles } from "@/components/play-part-styles";

export const tsumeShogiToneClassNames = {
  boardLine:
    "fill-none stroke-play-line stroke-(length:--border-width-play-rule) [vector-effect:non-scaling-stroke]",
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
  // 駒の影と紛れるので、選んだ升と持駒はへこませない。
  squareSelected: "bg-play-selected",
  squarePromotionTarget: "bg-play-own/30",
  squareLastMove: playPartStyles.relatedFace,
  squareRefutation: playPartStyles.wrongFace,
  squareRejected: playPartStyles.wrongFace,
  handSelected: "bg-play-selected",
  handRejected: playPartStyles.wrongFace,
  handHover: "not-aria-disabled:not-aria-pressed:hover:bg-play-related",
  /** 盤の外の背景に直に書くので、play-wrong より暗くして、字と背景のコントラスト比を 4.5 以上に保つ。 */
  refutationText: "text-[color-mix(in_oklab,var(--play-wrong)_70%,black)]",
  /** 明暗のある盤と駒の上でもフォーカスを見分けられるようにする。 */
  focusRing:
    "focus-visible:outline-[#1a1410] focus-visible:shadow-[0_0_0_2px_rgb(255_248_232)]",
  promotionOption: playPartStyles.outlinedTouch,
  clearGlow:
    "bg-[radial-gradient(circle_at_45%_40%,rgb(255_246_214/0.75),rgb(255_236_180/0)_80%)]",
  matedPieceTilt: "-rotate-[9deg]",
} as const;
