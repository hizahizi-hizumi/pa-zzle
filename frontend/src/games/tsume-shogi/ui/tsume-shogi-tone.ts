/** 盤の天面の、木目の画像の平均の色。 */
export const tsumeShogiBoardSurfaceColor = "#e5b86a";

export const tsumeShogiToneClassNames = {
  /** 盤の天面の、木目の画像の平均の色（`tsumeShogiBoardSurfaceColor`）。画像が読み込まれる前の盤と、木目を省く小さな図の盤に使う。 */
  boardSurface: "bg-[#e5b86a]",
  boardShadow:
    "shadow-[0_1px_1px_rgb(50_28_8/0.4),0_6px_10px_-2px_rgb(45_22_5/0.35),0_22px_40px_-6px_rgb(45_22_5/0.45)] dark:shadow-[0_1px_1px_rgb(0_0_0/0.8),0_8px_14px_rgb(0_0_0/0.7),0_26px_48px_rgb(0_0_0/0.8)]",
  boardSheen:
    "bg-[radial-gradient(ellipse_at_28%_18%,rgb(255_247_222/0.18),rgb(255_247_222/0)_55%),radial-gradient(ellipse_at_50%_50%,rgb(0_0_0/0)_62%,rgb(70_38_8/0.12)_100%)]",
  boardChamfer:
    "shadow-[inset_1px_1px_0_rgb(255_244_214/0.5),inset_-1px_-1px_0_rgb(95_55_18/0.45)]",
  boardSide:
    "bg-[linear-gradient(rgb(96_56_14/0.34),rgb(70_38_8/0.56))] shadow-[inset_0_1px_0_rgb(255_240_205/0.45),inset_0_-1px_0_rgb(50_26_6/0.55),inset_1px_0_0_rgb(255_240_205/0.2),inset_-1px_0_0_rgb(50_26_6/0.3)]",
  boardLine: "border-[#2a1b10]/70",
  boardEdge: "border-[#2a1b10]/80",
  boardStar: "bg-[#2a1b10]",
  coordinate: "text-[#4a3220]",
  howToPlayOperatedFrame: "border-[#111111]/80",
  figureLine: "stroke-[#2a1b10]/55",
  figureMark: "fill-[#2a1b10] stroke-[#2a1b10]",
  tableSurface: "bg-[#bbc09e] dark:bg-[#2b2b20]",
  komadaiSurface: "bg-[#d4a65c]",
  komadaiSide: "border-b-[3px] border-b-[#8f6226]",
  komadaiShadow:
    "shadow-[0_1px_1px_rgb(50_28_8/0.4),0_5px_9px_-2px_rgb(45_22_5/0.4),0_14px_24px_-6px_rgb(45_22_5/0.35),inset_1px_1px_0_rgb(255_240_205/0.4),inset_-1px_-1px_0_rgb(90_50_12/0.4)] dark:shadow-[0_1px_1px_rgb(0_0_0/0.8),0_6px_12px_rgb(0_0_0/0.7),0_16px_28px_rgb(0_0_0/0.7),inset_1px_1px_0_rgb(255_240_205/0.35),inset_-1px_-1px_0_rgb(90_50_12/0.4)]",
  handCount: "text-[#3b230b]",
  pieceBoxLabel: "text-[#5a4632] dark:text-[#cbb79c]",
  pieceFace: "fill-[#f3d68a]",
  pieceEdgeLight: "[stop-color:#fff4d8]",
  pieceShade: "[stop-color:#6e4518]",
  pieceSpecular: "[stop-color:#fff6dc]",
  pieceSide: "fill-[#c79a4a]",
  pieceSideEdge: "stroke-[#7a5220]/50",
  pieceShadow: "fill-[#2d1605]",
  /** 小さな図の駒の輪郭。小さいと面取りが見えないので、細い線で地から分ける。 */
  miniaturePieceOutline: "stroke-[#7a5224]/45",
  inkTop: "[stop-color:#4a3628]",
  inkMiddle: "[stop-color:#20150d]",
  inkBottom: "[stop-color:#120b06]",
  vermilionTop: "[stop-color:#e87a55]",
  vermilionMiddle: "[stop-color:#bd4024]",
  vermilionBottom: "[stop-color:#962d17]",
  inkFlat: "fill-[#20150d]",
  vermilionFlat: "fill-[#bd4024]",
  inkGroove: "fill-[#080402] stroke-[#20150d]",
  vermilionGroove: "fill-[#6a1c0c] stroke-[#bd4024]",
  glyphRim: "fill-[#fff8e6] stroke-[#fff8e6]",
  squareSelected: "bg-[#8a5a24]/14",
  squareLastMove: "bg-[#c8742a]/22",
  squareRefutation:
    "bg-[radial-gradient(circle_at_50%_50%,rgb(110_60_20/0.18),rgb(80_40_10/0.42)_95%)]",
  squareRejected: "bg-[#8a3a18]/25",
  handSelected: "bg-[#8a5a24]/14",
  handRejected: "bg-[#8a3a18]/25",
  handHover: "not-aria-disabled:not-aria-pressed:hover:bg-[#3b230b]/10",
  refutationText: "text-[#6b5a48] dark:text-[#b8a690]",
  /** キーボード操作の枠。暗い線と明るい線の二重線にし、どの木目の上でも見えるようにする。升の地は上書きしない。 */
  focusRing:
    "focus-visible:outline-[#1a1410] focus-visible:shadow-[0_0_0_2px_rgb(255_248_232)]",
  promotionPicker:
    "bg-[#e5b86a] shadow-[0_6px_14px_-4px_rgb(45_22_5/0.45),0_1px_2px_rgb(45_22_5/0.3)]",
  promotionLabel:
    "font-medium text-[#2a1b10] [text-shadow:0_0_2px_rgb(255_240_210),0_0_2px_rgb(255_240_210)]",
  clearGlow:
    "bg-[radial-gradient(circle_at_45%_40%,rgb(255_246_214/0.75),rgb(255_236_180/0)_80%)]",
  matedPieceTilt: "-rotate-[9deg]",
} as const;
