import {
  createInitialPackingPuzzleState,
  type PackingPuzzleBoard,
  type PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import { parseFilledBoard } from "@/games/packing-puzzle/puzzle/board.test-support";
import {
  canPlacePackingPuzzlePiece,
  isPackingPuzzleSolved,
} from "@/games/packing-puzzle/puzzle/rules";
import {
  dropPackingPuzzlePiece,
  tapPackingPuzzlePiece,
} from "@/games/packing-puzzle/puzzle/transitions";
import { createProblemSeededRandom } from "@/games/problem-seed";

const { board, filledState: solution } = parseFilledBoard([
  "AAAB#",
  "AABBB",
  "DD##C",
  "DDCCC",
]);
const squareIndex = 3;

describe("canPlacePackingPuzzlePiece", () => {
  const placed = createInitialPackingPuzzleState(board).with(squareIndex, {
    rotation: 0,
    position: { row: 2, column: 0 },
  });
  const cases = [
    ["空いた所", 0, { row: 0, column: 0 }, true],
    [
      "自分が今占めている所に重なる所",
      squareIndex,
      { row: 1, column: 0 },
      true,
    ],
    ["ほかのピースに重なる所", 0, { row: 1, column: 0 }, false],
    ["枠の欠けに掛かる所", 0, { row: 0, column: 2 }, false],
    ["枠の穴に掛かる所", squareIndex, { row: 2, column: 1 }, false],
    ["枠の左へはみ出す所", 0, { row: 0, column: -1 }, false],
    ["枠の下へはみ出す所", squareIndex, { row: 3, column: 0 }, false],
  ] as const;

  test.each(cases)(
    "%sに置けるかを判定すること",
    (_, pieceIndex, position, expected) => {
      const placeable = canPlacePackingPuzzlePiece(
        board,
        placed,
        pieceIndex,
        position,
      );

      expect(placeable).toBe(expected);
    },
  );
});

describe("isPackingPuzzleSolved", () => {
  const cases = [
    ["全部のピースが入った状態", solution, true],
    ["始めの状態", createInitialPackingPuzzleState(board), false],
    [
      "1個だけ手元に残した状態",
      solution.with(0, { rotation: 0, position: null }),
      false,
    ],
    [
      "全部置いてあるがピースどうしが重なる状態",
      solution.with(0, { rotation: 0, position: { row: 1, column: 0 } }),
      false,
    ],
  ] as const;

  test.each(cases)("%sを判定すること", (_, state, expected) => {
    const solved = isPackingPuzzleSolved(board, state);

    expect(solved).toBe(expected);
  });
});

type Bitmap = readonly string[];

function toBitmap({ pieces }: PackingPuzzleBoard, pieceIndex: number): Bitmap {
  const { rowCount, columnCount, cells } = pieces[pieceIndex]!;
  const rows = Array.from({ length: rowCount }, () =>
    new Array<string>(columnCount).fill("."),
  );
  for (const { row, column } of cells) {
    rows[row]![column] = "#";
  }
  return rows.map((row) => row.join(""));
}

/** 上下を逆にしてから行と列を入れ替えると、時計回りに90度回る。 */
function turnBitmap(bitmap: Bitmap): Bitmap {
  const upsideDown = bitmap.toReversed();
  return Array.from(bitmap[0]!, (_, column) =>
    upsideDown.map((row) => row[column]).join(""),
  );
}

/** 枠のマスを1つずつ塗る素朴な判定。塗れないマスがあれば `null`、塗れたら塗り残しの数を返す。 */
function countUnpaintedCells(
  target: PackingPuzzleBoard,
  state: PackingPuzzleState,
): number | null {
  const { rowCount, columnCount, openCells } = target.frame;
  const unpainted = Array.from({ length: rowCount }, (_, row) =>
    openCells.slice(row * columnCount, (row + 1) * columnCount),
  );
  for (const [pieceIndex, { rotation, position }] of state.entries()) {
    if (position === null) {
      continue;
    }
    let bitmap = toBitmap(target, pieceIndex);
    for (let turn = 0; turn < rotation; turn += 1) {
      bitmap = turnBitmap(bitmap);
    }
    for (const [row, line] of bitmap.entries()) {
      for (const [column, notation] of Array.from(line).entries()) {
        if (notation === ".") {
          continue;
        }
        const paintRow = unpainted[position.row + row];
        if (paintRow?.[position.column + column] !== true) {
          return null;
        }
        paintRow[position.column + column] = false;
      }
    }
  }
  return unpainted.flat().filter(Boolean).length;
}

describe("でたらめな操作の途中での判定", () => {
  const boards = [
    ["小さい枠", board],
    [
      "8×8 の枠",
      parseFilledBoard([
        "A##CCC##",
        "AAAAC#E#",
        "BBBBCEE#",
        "##BIIIE#",
        "D#BIIHEE",
        "DDDFGHHH",
        "##DFGGGH",
        "#FFFFGGH",
      ]).board,
    ],
  ] as const;

  test.each(boards)(
    "%sで、置けるかと完成したかが、マスを1つずつ塗る判定と一致すること",
    (name, target) => {
      const random = createProblemSeededRandom(name);
      function pick(limit: number) {
        return Math.floor(random() * limit);
      }
      const { rowCount, columnCount } = target.frame;
      let state = createInitialPackingPuzzleState(target);
      let placedCount = 0;
      const mismatches: unknown[] = [];

      for (let step = 0; step < 400; step += 1) {
        const pieceIndex = pick(target.pieces.length);
        const position = {
          row: pick(rowCount + 2) - 1,
          column: pick(columnCount + 2) - 1,
        };
        const naivePlaceable =
          countUnpaintedCells(
            target,
            state.with(pieceIndex, { ...state[pieceIndex]!, position }),
          ) !== null;
        const placeable = canPlacePackingPuzzlePiece(
          target,
          state,
          pieceIndex,
          position,
        );
        if (placeable !== naivePlaceable) {
          mismatches.push({ state, pieceIndex, position });
        }
        placedCount += placeable ? 1 : 0;
        state =
          random() < 0.3
            ? tapPackingPuzzlePiece(target, state, pieceIndex)
            : dropPackingPuzzlePiece(target, state, pieceIndex, position);
        const naiveSolved = countUnpaintedCells(target, state) === 0;
        if (isPackingPuzzleSolved(target, state) !== naiveSolved) {
          mismatches.push({ state });
        }
      }

      expect(mismatches).toEqual([]);
      expect(placedCount).toBeGreaterThan(20);
    },
  );
});
