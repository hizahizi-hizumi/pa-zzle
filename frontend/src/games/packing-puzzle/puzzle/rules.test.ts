import {
  createInitialPackingPuzzleState,
  type PackingPuzzleBoard,
  type PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import { parseFilledBoard } from "@/games/packing-puzzle/puzzle/board.test-support";
import {
  canPlacePackingPuzzlePiece,
  findPackingPuzzleObstacle,
  isPackingPuzzlePieceHalfOverFrame,
  isPackingPuzzlePieceOverFrame,
  isPackingPuzzleSolved,
  listPackingPuzzleBlockedCells,
} from "@/games/packing-puzzle/puzzle/rules";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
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
const { board: largeBoard, filledState: largeSolution } = parseFilledBoard([
  "A##CCC##",
  "AAAAC#E#",
  "BBBBCEE#",
  "##BIIIE#",
  "D#BIIHEE",
  "DDDFGHHH",
  "##DFGGGH",
  "#FFFFGGH",
]);
const squareIndex = 3;

describe("listPackingPuzzleBlockedCells", () => {
  const placed = createInitialPackingPuzzleState(board).with(0, {
    rotation: 0,
    position: { row: 0, column: 0 },
  });
  const cases = [
    ["枠の外に出るマス", { row: 3, column: 0 }, ["4,0", "4,1"]],
    ["ほかのピースに重なるマス", { row: 1, column: 1 }, ["1,1", "2,2"]],
    ["欠けに掛かるマス", { row: 0, column: 3 }, ["0,4"]],
  ] as const;

  test.each(cases)("%sだけを返すこと", (_, position, expected) => {
    const blocked = listPackingPuzzleBlockedCells(
      board,
      placed,
      squareIndex,
      position,
    );

    expect(blocked.map(({ row, column }) => `${row},${column}`)).toEqual(
      expected,
    );
  });
});

describe("findPackingPuzzleObstacle", () => {
  const placed = createInitialPackingPuzzleState(board).with(0, {
    rotation: 0,
    position: { row: 0, column: 0 },
  });
  const cases = [
    ["置ける所", { row: 2, column: 0 }, null],
    ["枠の外とほかのピースに掛かる所", { row: 0, column: -1 }, "outside"],
    ["置けないマスに掛かる所", { row: 0, column: 3 }, "closed-cell"],
    ["ほかのピースだけに重なる所", { row: 0, column: 1 }, "piece"],
  ] as const;

  test.each(cases)("%sで妨げる物を返すこと", (_, position, expected) => {
    const obstacle = findPackingPuzzleObstacle(
      board,
      placed,
      squareIndex,
      position,
    );

    expect(obstacle).toBe(expected);
  });
});

describe("isPackingPuzzlePieceOverFrame", () => {
  const initial = createInitialPackingPuzzleState(board);
  const cases = [
    ["枠の上の端に1段だけ掛かる所", { row: -1, column: 0 }, true],
    ["枠の上へ離れた所", { row: -2, column: 0 }, false],
    ["枠の右の端に1列だけ掛かる所", { row: 0, column: 4 }, true],
    ["枠の右へ離れた所", { row: 0, column: 5 }, false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, position, expected) => {
    const over = isPackingPuzzlePieceOverFrame(
      board,
      initial,
      squareIndex,
      position,
    );

    expect(over).toBe(expected);
  });
});

describe("isPackingPuzzlePieceHalfOverFrame", () => {
  const initial = createInitialPackingPuzzleState(board);
  const cases = [
    [
      "4マスのうち2マスが枠の下へ出る所",
      squareIndex,
      { row: 3, column: 0 },
      true,
    ],
    [
      "4マスのうち3マスが枠の角の外へ出る所",
      squareIndex,
      { row: 3, column: 4 },
      false,
    ],
    ["5マスのうち2マスが枠の下へ出る所", 0, { row: 3, column: 0 }, true],
    ["枠の下へ離れた所", squareIndex, { row: 4, column: 0 }, false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, pieceIndex, position, expected) => {
    const half = isPackingPuzzlePieceHalfOverFrame(
      board,
      initial,
      pieceIndex,
      position,
    );

    expect(half).toBe(expected);
  });
});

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
    ["枠の左へはみ出す所", squareIndex, { row: 2, column: -1 }, false],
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
  type Operation = {
    pieceIndex: number;
    position: PackingPuzzleCell;
    taps: boolean;
  };
  type Walk = {
    mismatches: unknown[];
    placedCount: number;
    solvedCount: number;
  };

  /** `operations` を順に行い、置けるかと完成したかを、マスを1つずつ塗る判定と突き合わせる。 */
  function walk(
    target: PackingPuzzleBoard,
    start: PackingPuzzleState,
    operations: readonly Operation[],
  ): Walk {
    const result: Walk = { mismatches: [], placedCount: 0, solvedCount: 0 };
    let state = start;
    for (const { pieceIndex, position, taps } of operations) {
      const placeable = canPlacePackingPuzzlePiece(
        target,
        state,
        pieceIndex,
        position,
      );
      const naivePlaceable =
        countUnpaintedCells(
          target,
          state.with(pieceIndex, { ...state[pieceIndex]!, position }),
        ) !== null;
      state = taps
        ? tapPackingPuzzlePiece(target, state, pieceIndex)
        : dropPackingPuzzlePiece(target, state, pieceIndex, position);
      const solved = isPackingPuzzleSolved(target, state);
      const naiveSolved = countUnpaintedCells(target, state) === 0;
      if (placeable !== naivePlaceable || solved !== naiveSolved) {
        result.mismatches.push({ state, pieceIndex, position });
      }
      result.placedCount += placeable ? 1 : 0;
      result.solvedCount += naiveSolved ? 1 : 0;
    }
    return result;
  }

  const boards = [
    { name: "小さい枠", target: board, answer: solution },
    { name: "8×8 の枠", target: largeBoard, answer: largeSolution },
  ];

  const walksFromStart = boards.map(({ name, target }) => {
    const random = createProblemSeededRandom(name);
    const { rowCount, columnCount } = target.frame;
    return {
      name,
      target,
      start: createInitialPackingPuzzleState(target),
      operations: Array.from({ length: 400 }, () => ({
        pieceIndex: Math.floor(random() * target.pieces.length),
        position: {
          row: Math.floor(random() * (rowCount + 2)) - 1,
          column: Math.floor(random() * (columnCount + 2)) - 1,
        },
        taps: random() < 0.3,
      })),
    };
  });

  test.each(walksFromStart)(
    "$name を始めの状態から歩いて、置けるかと完成したかが、マスを1つずつ塗る判定と一致すること",
    ({ target, start, operations }) => {
      const { mismatches, placedCount } = walk(target, start, operations);

      expect(mismatches).toEqual([]);
      expect(placedCount).toBeGreaterThan(20);
    },
  );

  const walksNearAnswer = boards.map(({ name, target, answer }) => {
    const random = createProblemSeededRandom(name);
    const removedIndices = [0, target.pieces.length - 1] as const;
    return {
      name,
      target,
      start: removedIndices.reduce<PackingPuzzleState>(
        (state, pieceIndex) =>
          state.with(pieceIndex, { ...state[pieceIndex]!, position: null }),
        answer,
      ),
      // 外したピースを答えの1マス以内へ戻す手だけを引き、完成と、完成から外れる手を何度も通す。
      // 回すと答えの向きから外れて完成に戻れなくなるので、押す手は引かない。
      operations: Array.from({ length: 400 }, () => {
        const pieceIndex = removedIndices[random() < 0.5 ? 0 : 1];
        const { row, column } = answer[pieceIndex]!.position!;
        return {
          pieceIndex,
          position: {
            row: row + Math.floor(random() * 3) - 1,
            column: column + Math.floor(random() * 3) - 1,
          },
          taps: false,
        };
      }),
    };
  });

  test.each(walksNearAnswer)(
    "$name を答えから2個外した状態から歩いて、置けるかと完成したかが、完成の前後もマスを1つずつ塗る判定と一致すること",
    ({ target, start, operations }) => {
      const { mismatches, solvedCount } = walk(target, start, operations);

      expect(mismatches).toEqual([]);
      expect(solvedCount).toBeGreaterThan(0);
    },
  );
});
