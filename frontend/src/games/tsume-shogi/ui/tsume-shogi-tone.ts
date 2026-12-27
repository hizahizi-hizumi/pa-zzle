import { playPartStyles } from "@/components/play-part-styles";

export const tsumeShogiToneClassNames = {
  boardLine: playPartStyles.rule,
  boardLettering: "text-play-given",
  howToPlayOperatedFrame: "border-[#111111]/80",
  figureMark: "fill-play-given stroke-play-given",
  handCount: playPartStyles.given,
  // 将棋の駒は木の色が決まっているので、`play-touch` の白ではなく木の色で塗る。
  pieceFace: "fill-[#fbf0d2] stroke-play-line",
  ink: "fill-play-given",
  vermilion: "fill-[#a3341f]",
  squarePromotionTarget: "bg-play-own/30",
  squareLastMove: playPartStyles.relatedFace,
  squareWrongCheck: playPartStyles.wrongFace,
  squareRejected: playPartStyles.wrongFace,
  handRejected: playPartStyles.wrongFace,
  handHover: "not-aria-disabled:not-aria-pressed:hover:bg-play-related",
  wrongCheckText: playPartStyles.wrong,
  /** 明暗のある盤と駒の上でもフォーカスを見分けられるようにする。 */
  focusRing:
    "focus-visible:outline-[#1a1410] focus-visible:shadow-[0_0_0_2px_rgb(255_248_232)]",
  promotionOption: playPartStyles.outlinedTouch,
  clearGlow:
    "bg-[radial-gradient(circle_at_45%_40%,rgb(255_246_214/0.75),rgb(255_236_180/0)_80%)]",
  matedPieceTilt: "-rotate-[9deg]",
} as const;
