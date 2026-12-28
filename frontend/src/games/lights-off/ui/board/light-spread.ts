import {
  getLightsOffCellPosition,
  type LightsOffBoard,
} from "@/games/lights-off/puzzle/board";
import { listLightsOffAffectedCells } from "@/games/lights-off/puzzle/rules";
import { MOTION_EASING } from "@/lib/motion";

type SpreadFrom = "center" | "top" | "bottom" | "left" | "right";

export type LightSpread = { cellIndex: number; from: SpreadFrom };

/** 押した窓の動きは真ん中から、隣の窓の動きは押した窓に近い辺から始まる。 */
export function listLightSpreads(
  board: LightsOffBoard,
  pressedCellIndex: number,
): LightSpread[] {
  const pressed = getLightsOffCellPosition(board.size, pressedCellIndex);
  function getStart(cellIndex: number): SpreadFrom {
    const { row, column } = getLightsOffCellPosition(board.size, cellIndex);
    if (row !== pressed.row) {
      return row < pressed.row ? "bottom" : "top";
    }
    if (column !== pressed.column) {
      return column < pressed.column ? "right" : "left";
    }
    return "center";
  }
  return listLightsOffAffectedCells(board, pressedCellIndex).map(
    (cellIndex) => ({ cellIndex, from: getStart(cellIndex) }),
  );
}

// 切り抜きの端は画素にそろわず、窓の面の端はそろう。端がずれる位置でも前の明るさが線で残らないよう、動かさない辺を窓の外まで広げる。
const OUT = "-1px";
const wholeInset = `inset(${OUT} ${OUT} ${OUT} ${OUT})`;

const clipPaths = {
  center: {
    turnedOn: ["circle(0% at 50% 50%)", "circle(72% at 50% 50%)"],
    turnedOff: ["circle(72% at 50% 50%)", "circle(0% at 50% 50%)"],
  },
  top: {
    turnedOn: [`inset(${OUT} ${OUT} 100% ${OUT})`, wholeInset],
    turnedOff: [wholeInset, `inset(100% ${OUT} ${OUT} ${OUT})`],
  },
  bottom: {
    turnedOn: [`inset(100% ${OUT} ${OUT} ${OUT})`, wholeInset],
    turnedOff: [wholeInset, `inset(${OUT} ${OUT} 100% ${OUT})`],
  },
  left: {
    turnedOn: [`inset(${OUT} 100% ${OUT} ${OUT})`, wholeInset],
    turnedOff: [wholeInset, `inset(${OUT} ${OUT} ${OUT} 100%)`],
  },
  right: {
    turnedOn: [`inset(${OUT} ${OUT} ${OUT} 100%)`, wholeInset],
    turnedOff: [wholeInset, `inset(${OUT} 100% ${OUT} ${OUT})`],
  },
} as const satisfies Record<
  SpreadFrom,
  Record<"turnedOn" | "turnedOff", readonly [string, string]>
>;

const LIGHT_SPREAD_MS = 110;
const NEIGHBOR_DELAY_MS = 70;
/** 押してから、隣の窓まで変わり終わるまでの長さ。 */
export const LIGHT_SPREAD_TOTAL_MS = NEIGHBOR_DELAY_MS + LIGHT_SPREAD_MS;

/** 窓の明かりの層を、今の明るさへ変わる途中から見せる。層の最後の姿は、呼ぶ前に決めてあるものとする。 */
export function animateLightSpread(
  lightLayer: Element,
  from: SpreadFrom,
  lit: boolean,
): Animation | null {
  const [start, end] = clipPaths[from][lit ? "turnedOn" : "turnedOff"];
  return (
    lightLayer.animate?.(
      [
        { opacity: 1, clipPath: start },
        { opacity: 1, clipPath: end },
      ],
      {
        duration: LIGHT_SPREAD_MS,
        delay: from === "center" ? 0 : NEIGHBOR_DELAY_MS,
        easing: MOTION_EASING.standard,
        fill: "backwards",
      },
    ) ?? null
  );
}
