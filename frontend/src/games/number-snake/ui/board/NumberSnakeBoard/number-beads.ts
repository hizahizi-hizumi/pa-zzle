import type { NumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import type { NumberSnakeLink } from "@/games/number-snake/puzzle/rules";
import {
  type BoardPoint,
  getCellCenter,
  getShapeCellCenter,
} from "@/games/number-snake/ui/board/board-geometry";

export type BeadEnd = {
  /** 1はしっぽ、最後の数字は頭。 */
  kind: "tail" | "head";
  /** 右を0度とした時計回り。 */
  outwardAngle: number;
};

/** 数字を載せる丸。 */
export type NumberBead = {
  number: number;
  cellIndex: number;
  center: BoardPoint;
  end: BeadEnd | null;
};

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

export function listNumberBeads(
  size: number,
  numbers: NumberSnakeNumbers,
  links: readonly NumberSnakeLink[],
): NumberBead[] {
  function createEnd(number: number, cellIndex: number): BeadEnd | null {
    if (number !== 1 && number !== numbers.length) {
      return null;
    }
    const isTail = number === 1;
    const link = isTail ? links[0] : links.at(-1);
    const neighborCellIndex =
      link?.state === "connected" ? link.cellIndices[isTail ? 1 : 0] : null;
    return {
      kind: isTail ? "tail" : "head",
      outwardAngle: getOutwardAngle(size, cellIndex, neighborCellIndex),
    };
  }

  return numbers.flatMap((number, cellIndex) =>
    number === null
      ? []
      : [
          {
            number,
            cellIndex,
            center: getShapeCellCenter(size, cellIndex),
            end: createEnd(number, cellIndex),
          },
        ],
  );
}
