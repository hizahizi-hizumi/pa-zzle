import {
  type CellSet,
  countCells,
  emptyCellSet,
  getHighestCell,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  countLightsOffCells,
  getLightsOffBoardKey,
  type LightsOffBoard,
} from "@/games/lights-off/puzzle/board";
import { listLightsOffAffectedCells } from "@/games/lights-off/puzzle/rules";

/**
 * 見ただけで押すマスが分かる形。1マス押した十字か、隣り合う2マスを押した輪。
 * - `surroundingCells`: 押した跡と、その外側の1周り。
 * - `litCells`: そのうち点いているマス。ほかが全部消えていれば、離れた1つの形として見える。
 */
export type LightsOffKnownShape = {
  pressedCells: readonly number[];
  surroundingCells: readonly number[];
  litCells: ReadonlySet<number>;
};

/**
 * 解法器が読む盤。
 * - `crosses`: マスの番号ごとの、そのマスを押すと入れ替わるマス。穴では空。
 * - `unchangingPresses`: 押しても明かりが変わらない押し方の全部。何も押さない押し方を含む。
 */
export type LightsOffReadingBoard = LightsOffBoard & {
  cellCount: number;
  crosses: readonly (readonly number[])[];
  unchangingPresses: readonly CellSet[];
  knownShapes: readonly LightsOffKnownShape[];
};

function listKnownShapes(
  size: number,
  crosses: readonly (readonly number[])[],
): LightsOffKnownShape[] {
  const pressedCellGroups = crosses.flatMap((cross, cellIndex) => [
    ...(cross.length > 0 ? [[cellIndex]] : []),
    ...[cellIndex + 1, cellIndex + size]
      .filter((other) => cross.includes(other))
      .map((other) => [cellIndex, other]),
  ]);
  return pressedCellGroups.map((pressedCells) => {
    const changedCells = pressedCells.flatMap(
      (cellIndex) => crosses[cellIndex]!,
    );
    return {
      pressedCells,
      surroundingCells: [
        ...new Set(changedCells.flatMap((cellIndex) => crosses[cellIndex]!)),
      ],
      litCells: new Set(
        changedCells.filter(
          (cellIndex) =>
            changedCells.filter((other) => other === cellIndex).length === 1,
        ),
      ),
    };
  });
}

function listUnchangingPresses(
  crosses: readonly (readonly number[])[],
): CellSet[] {
  const basis = new Map<number, { affected: CellSet; presses: CellSet }>();
  let unchangingPresses: CellSet[] = [emptyCellSet];
  crosses.forEach((cross, cellIndex) => {
    if (cross.length === 0) {
      return;
    }
    let affected = toCellSet(cross);
    let presses = toCellSet([cellIndex]);
    while (affected !== emptyCellSet) {
      const highestCell = getHighestCell(affected);
      const pivot = basis.get(highestCell);
      if (pivot === undefined) {
        basis.set(highestCell, { affected, presses });
        return;
      }
      affected ^= pivot.affected;
      presses ^= pivot.presses;
    }
    unchangingPresses = unchangingPresses.flatMap((cells) => [
      cells,
      cells ^ presses,
    ]);
  });
  return unchangingPresses;
}

const readingBoards = new Map<string, LightsOffReadingBoard>();

export function getLightsOffReadingBoard(
  board: LightsOffBoard,
): LightsOffReadingBoard {
  const { size } = board;
  const key = getLightsOffBoardKey(board);
  const known = readingBoards.get(key);
  if (known !== undefined) {
    return known;
  }
  const cellCount = countLightsOffCells(board);
  const crosses = Array.from({ length: cellCount }, (_, cellIndex) =>
    listLightsOffAffectedCells(board, cellIndex),
  );
  const readingBoard = {
    ...board,
    cellCount,
    crosses,
    unchangingPresses: listUnchangingPresses(crosses),
    knownShapes: listKnownShapes(size, crosses),
  };
  readingBoards.set(key, readingBoard);
  return readingBoard;
}

/** `solution` と同じ明かりを消せる押し方の、押すマスの数の最小。 */
export function getLightsOffMinimumPressCount(
  { unchangingPresses }: LightsOffReadingBoard,
  solution: readonly number[],
): number {
  const presses = toCellSet(solution);
  return Math.min(
    ...unchangingPresses.map((cells) => countCells(presses ^ cells)),
  );
}

/** 消せる明かりか。押しても変わらない押し方のどれとも、偶数マスで重なる明かりだけが消せる。 */
export function areLightsOffLightsSolvable(
  { unchangingPresses }: LightsOffReadingBoard,
  lights: readonly boolean[],
): boolean {
  const litCells = toCellSet(
    lights.flatMap((lit, cellIndex) => (lit ? [cellIndex] : [])),
  );
  return unchangingPresses.every(
    (cells) => countCells(cells & litCells) % 2 === 0,
  );
}

/**
 * 1段ずつ追って消すときに、当てて押さないといけないマスの数の最小。
 * 追うときは、すぐ手前のマスの明かりから、次に押すマスが決まる。手前にマスが無いと、当てて押すしかない。上下左右のどの向きから追うかと、
 * `solution` と同じ明かりを消せるどの押し方にするかは、いちばん少なくなるように選べるとする。
 */
export function countChaseStarts(
  { size, crosses, unchangingPresses }: LightsOffReadingBoard,
  solution: readonly number[],
): number {
  const presses = toCellSet(solution);
  const startsByDirection = [-size, size, -1, 1].map((offset) =>
    toCellSet(
      crosses.flatMap((cross, cellIndex) =>
        cross.length > 0 && !cross.includes(cellIndex + offset)
          ? [cellIndex]
          : [],
      ),
    ),
  );
  return Math.min(
    ...unchangingPresses.flatMap((cells) =>
      startsByDirection.map((starts) => countCells((presses ^ cells) & starts)),
    ),
  );
}
