import type { NumberSnakeLink } from "@/games/number-snake/puzzle/rules";
import {
  type BoardPoint,
  getCellCenter,
} from "@/games/number-snake/ui/board/board-geometry";

/** 蛇の形を描く座標は、マスの一辺を100とする。 */
export const SHAPE_CELL_SIZE = 100;

export const BODY_WIDTH = 54;

/** 斜めの交わりで、下を通る胴の切り口と、上を通る胴との間。 */
const UNDERPASS_GAP = 4;

type ConnectedLink = NumberSnakeLink & { state: "connected" };

/** 続く数字1組の胴。交わりの下を通る組は、間の空いた2本になる。どの道も小さい数字の側から始まる。 */
export type BodyLink = { number: number; paths: readonly string[] };

/** つながった数字の関節。胴の端と曲がり角の外側を丸く閉じる。 */
export type BodyJoint = { number: number } & BoardPoint;

function isConnected(link: NumberSnakeLink): link is ConnectedLink {
  return link.state === "connected";
}

function move(from: BoardPoint, to: BoardPoint, distance: number): BoardPoint {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  return {
    x: from.x + ((to.x - from.x) * distance) / length,
    y: from.y + ((to.y - from.y) * distance) / length,
  };
}

function format({ x, y }: BoardPoint): string {
  return `${Number(x.toFixed(2))} ${Number(y.toFixed(2))}`;
}

/** 斜めに交わる2組のうち、下を通る組の小さい方の数字。大きい数字の組が上を通る。 */
function listUnderpassNumbers(
  size: number,
  links: readonly NumberSnakeLink[],
): ReadonlySet<number> {
  const numberByCrossing = new Map<string, number>();
  const underpasses = new Set<number>();
  for (const { number, cellIndices } of links.filter(isConnected)) {
    const from = getCellCenter(size, cellIndices[0]);
    const to = getCellCenter(size, cellIndices[1]);
    if (from.x === to.x || from.y === to.y) {
      continue;
    }
    const crossing = `${from.x + to.x}:${from.y + to.y}`;
    const under = numberByCrossing.get(crossing);
    if (under !== undefined) {
      underpasses.add(under);
    }
    numberByCrossing.set(crossing, number);
  }
  return underpasses;
}

function getShapePoint(size: number, cellIndex: number): BoardPoint {
  const { x, y } = getCellCenter(size, cellIndex);
  return { x: x * SHAPE_CELL_SIZE, y: y * SHAPE_CELL_SIZE };
}

export function listBodyJoints(
  size: number,
  links: readonly NumberSnakeLink[],
): BodyJoint[] {
  const cellIndexByNumber = new Map(
    links
      .filter(isConnected)
      .flatMap(({ number, cellIndices }): [number, number][] => [
        [number, cellIndices[0]],
        [number + 1, cellIndices[1]],
      ]),
  );
  return Array.from(cellIndexByNumber, ([number, cellIndex]) => ({
    number,
    ...getShapePoint(size, cellIndex),
  }));
}

export function listBodyLinks(
  size: number,
  links: readonly NumberSnakeLink[],
): BodyLink[] {
  const underpasses = listUnderpassNumbers(size, links);
  return links.filter(isConnected).map(({ number, cellIndices }) => {
    const from = getShapePoint(size, cellIndices[0]);
    const to = getShapePoint(size, cellIndices[1]);
    if (!underpasses.has(number)) {
      return { number, paths: [`M${format(from)}L${format(to)}`] };
    }
    const cutDistance =
      Math.hypot(to.x - from.x, to.y - from.y) / 2 -
      BODY_WIDTH / 2 -
      UNDERPASS_GAP;
    return {
      number,
      paths: [
        `M${format(from)}L${format(move(from, to, cutDistance))}`,
        `M${format(move(to, from, cutDistance))}L${format(to)}`,
      ],
    };
  });
}

/**
 * 頭としっぽが向く角度（右を0度とした時計回り）。つながった相手の反対を向く。
 * つながる前は、続く先を知らせないよう、盤の中心の反対を向く。
 */
export function getOutwardAngle(
  size: number,
  cellIndex: number,
  neighborCellIndex: number | null,
): number {
  const cell = getCellCenter(size, cellIndex);
  const from =
    neighborCellIndex === null
      ? { x: size / 2, y: size / 2 }
      : getCellCenter(size, neighborCellIndex);
  const x = cell.x - from.x;
  const y = cell.y - from.y;
  return x === 0 && y === 0
    ? -90
    : Math.round((Math.atan2(y, x) * 180) / Math.PI / 45) * 45;
}

export const _private = { listUnderpassNumbers };
