import {
  type BridgesBoard,
  getBridgesNetwork,
} from "@/games/bridges/puzzle/board";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import {
  getIslandCenter,
  getPhoneCellSize,
  ISLAND_RADIUS,
} from "@/games/bridges/ui/board/board-geometry";
import {
  getWidestFootprintHalfWidth,
  RAIL_OVERHANG_PX,
} from "@/games/bridges/ui/board/plank-layout";

/** 外周の島の外側の縁を盤面の左上とし、スマートフォンの画面の1pxを1とする座標。 */
type SeaPoint = { x: number; y: number };

export type SeaArea = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

/** 画面全体の海。`covers` は、字やボタンを置くので波を描かない範囲。 */
export type OpenSea = { visible: SeaArea; covers: readonly SeaArea[] };

export type SeaWave = SeaPoint & { length: number };

/** マスの端から島の縁まで。マス幅を1とする。 */
export const SHORE_INSET = 0.5 - ISLAND_RADIUS;

export const WAVE_STROKE_WIDTH = 1.5;

const WAVE_LENGTHS = { small: 9, large: 15 } as const;

/** 周期が格子状に見えないよう、互いに割り切れない寸法の区画を重ねる。 */
const waveTiles = [
  {
    width: 199,
    height: 136,
    marks: [
      { x: -13, y: -1, size: "large" },
      { x: 110, y: -6, size: "small" },
      { x: 141, y: 60, size: "small" },
      { x: 46, y: 91, size: "large" },
    ],
  },
  {
    width: 271,
    height: 177,
    marks: [
      { x: 27, y: 89, size: "small" },
      { x: 171, y: 55, size: "large" },
      { x: 207, y: -9, size: "small" },
    ],
  },
] as const;

const WAVE_SPACING = 34;
/** 説明する橋や手の印より目立たないよう、図では波をまばらにする。 */
export const FIGURE_WAVE_SPACING = 160;
const ISLAND_CLEARANCE = 13;
const DOT_CLEARANCE = { alongWave: 6, acrossWave: 9 } as const;

function toSeaPoint(cell: number, { x, y }: SeaPoint): SeaPoint {
  return { x: (x - SHORE_INSET) * cell, y: (y - SHORE_INSET) * cell };
}

function listTiledWaves(area: SeaArea): SeaWave[] {
  return waveTiles.flatMap(({ width, height, marks }) => {
    const waves: SeaWave[] = [];
    for (
      let tileX = Math.floor(area.left / width) - 1;
      tileX * width <= area.right;
      tileX += 1
    ) {
      for (
        let tileY = Math.floor(area.top / height) - 1;
        tileY * height <= area.bottom;
        tileY += 1
      ) {
        for (const { x, y, size } of marks) {
          const length = WAVE_LENGTHS[size];
          const wave = { x: x + tileX * width, y: y + tileY * height, length };
          if (
            wave.x >= area.left &&
            wave.x + length <= area.right &&
            wave.y >= area.top &&
            wave.y <= area.bottom
          ) {
            waves.push(wave);
          }
        }
      }
    }
    return waves;
  });
}

function listOpenWaves(
  board: BridgesBoard,
  area: SeaArea,
  spacing: number,
): SeaWave[] {
  const cell = getPhoneCellSize(board);
  const islands = board.islands.map((island) =>
    toSeaPoint(cell, getIslandCenter(island)),
  );
  const cellCenters = Array.from(
    { length: board.width * board.height },
    (_, index) =>
      toSeaPoint(cell, {
        x: (index % board.width) + 0.5,
        y: Math.floor(index / board.width) + 0.5,
      }),
  );
  const chosen: SeaWave[] = [];
  for (const wave of listTiledWaves(area)) {
    const center = { x: wave.x + wave.length / 2, y: wave.y };
    const overlaps =
      islands.some(
        ({ x, y }) =>
          Math.hypot(x - center.x, y - center.y) <
          cell * ISLAND_RADIUS + ISLAND_CLEARANCE,
      ) ||
      cellCenters.some(
        ({ x, y }) =>
          Math.abs(x - center.x) < wave.length / 2 + DOT_CLEARANCE.alongWave &&
          Math.abs(y - center.y) < DOT_CLEARANCE.acrossWave,
      ) ||
      chosen.some(
        (other) =>
          Math.hypot(
            other.x + other.length / 2 - center.x,
            other.y - center.y,
          ) < spacing,
      );
    if (!overlaps) {
      chosen.push(wave);
    }
  }
  return chosen;
}

/** 波の線が覆う範囲。 */
function getWaveArea({ x, y, length }: SeaWave): SeaArea {
  const halfStroke = WAVE_STROKE_WIDTH / 2;
  // 波は、長さの1/4だけ離した制御点の2次曲線を2つ続けて描くので、山と谷は長さの1/8になる。
  const amplitude = length / 8;
  return {
    left: x - halfStroke,
    top: y - amplitude - halfStroke,
    right: x + length + halfStroke,
    bottom: y + amplitude + halfStroke,
  };
}

function isWholeWaveInside(wave: SeaWave, area: SeaArea): boolean {
  const { left, top, right, bottom } = getWaveArea(wave);
  return (
    left >= area.left &&
    top >= area.top &&
    right <= area.right &&
    bottom <= area.bottom
  );
}

function touchesWave(wave: SeaWave, area: SeaArea): boolean {
  const { left, top, right, bottom } = getWaveArea(wave);
  return (
    right > area.left &&
    left < area.right &&
    bottom > area.top &&
    top < area.bottom
  );
}

function listBridgeAreas(
  board: BridgesBoard,
  bridges: readonly BridgeCount[],
): SeaArea[] {
  const cell = getPhoneCellSize(board);
  return getBridgesNetwork(board).edges.flatMap(
    ({ from, to, orientation }, edge) => {
      const count = bridges[edge]!;
      if (count === 0) {
        return [];
      }
      const start = toSeaPoint(cell, getIslandCenter(board.islands[from]!));
      const end = toSeaPoint(cell, getIslandCenter(board.islands[to]!));
      const halfWidth =
        getWidestFootprintHalfWidth(count) * cell + RAIL_OVERHANG_PX;
      const [sideX, sideY] =
        orientation === "horizontal" ? [0, halfWidth] : [halfWidth, 0];
      return [
        {
          left: start.x - sideX,
          top: start.y - sideY,
          right: end.x + sideX,
          bottom: end.y + sideY,
        },
      ];
    },
  );
}

/** 橋を架けても下になる波が消えるだけで、ほかの波は動かないよう、橋と重なる波は並べ終えてから除く。 */
export function listSeaWaves(
  board: BridgesBoard,
  bridges: readonly BridgeCount[],
  area: SeaArea,
  spacing: number = WAVE_SPACING,
): SeaWave[] {
  const bridgeAreas = listBridgeAreas(board, bridges);
  return listOpenWaves(board, area, spacing).filter(
    (wave) => !bridgeAreas.some((bridge) => touchesWave(wave, bridge)),
  );
}

/** 横に長い画面と縦に長い画面でも、盤面の周りの海を覆う範囲。 */
const OPEN_SEA_AREA = { left: -600, top: -250, right: 945, bottom: 800 };

/** 画面の大きさが変わっても波が動かないよう、いつも同じ範囲に並べてから、途中で切れる波を除く。 */
export function listOpenSeaWaves(
  board: BridgesBoard,
  bridges: readonly BridgeCount[],
  { visible, covers }: OpenSea,
): SeaWave[] {
  return listSeaWaves(board, bridges, OPEN_SEA_AREA).filter(
    (wave) =>
      isWholeWaveInside(wave, visible) &&
      !covers.some((cover) => touchesWave(wave, cover)),
  );
}

export const _private = { isWholeWaveInside };
