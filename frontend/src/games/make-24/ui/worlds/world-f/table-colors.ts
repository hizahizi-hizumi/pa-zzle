/** 卓にある色。布の緑・紙・刷った墨・刷った赤・青いペン・金の糸だけで描く。 */
export const tableColors = {
  felt: "#1d4a3f",
  feltThread: "#4f7f6e",
  paper: "#f7f4ea",
  paperEdge: "#d3cdba",
  /** 重なった札の切れ目。 */
  paperFold: "#a59c82",
  /** 重なりの下になったチップの面と模様。 */
  underPaper: "#d9d2bd",
  underPen: "#7a8ca3",
  print: "#26282b",
  printRed: "#a8402f",
  pen: "#274a78",
  goldThread: "#dcb962",
  goldThreadShade: "#a5823a",
  goldBright: "#f3cf6d",
} as const;

/** 紙も札も、左上の灯りから右下へ短い影を1つ落とす。 */
export const restingShadow = "0.5cqw 0.7cqw 1cqw rgb(6 24 19 / 0.42)";
export const liftedShadow = "1.5cqw 2.6cqw 2.6cqw rgb(6 24 19 / 0.45)";

/** 灯りの外に置いたように沈めた札。 */
export const SHADED_FILTER = "brightness(0.68) saturate(0.55)";
