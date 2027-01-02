import {
  getPipePuzzleSourceCell,
  type PipePuzzleBoard,
} from "@/games/pipe-puzzle/puzzle/board";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import {
  countPipeTurns,
  listPipeOpenings,
} from "@/games/pipe-puzzle/puzzle/pipe";
import {
  isPipePuzzleSolved,
  listPipePuzzleWaterRoutes,
  listPipePuzzleWaterSteps,
} from "@/games/pipe-puzzle/puzzle/rules";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
} from "@/games/problem-seed";

type Grid = { board: PipePuzzleBoard; turns: readonly number[] };

/** 開いた向きを上1・右2・下4・左8の和で表したときの、罫線の文字。 */
const notationByOpenings: Record<number, string> = {
  1: "╵",
  2: "╶",
  3: "└",
  4: "╷",
  5: "│",
  6: "┌",
  7: "├",
  8: "╴",
  9: "┘",
  10: "─",
  11: "┴",
  12: "┐",
  13: "┤",
  14: "┬",
};

/** 三つまたまでで全部のマスをつないだ木を無作為に作り、答えの向きの盤にする。 */
function createAnswerGrid(
  columns: number,
  rows: number,
  random: ProblemRandom,
): Grid {
  const offsets = [-columns, 1, columns, -1];
  const openings = Array.from({ length: columns * rows }, () => 0);
  const connected = [Math.floor(random() * openings.length)];
  while (connected.length < openings.length) {
    const joints = connected.flatMap((cell) =>
      offsets.flatMap((offset, direction) => {
        const next = cell + offset;
        const inside =
          next >= 0 &&
          next < openings.length &&
          (direction % 2 === 0 ||
            Math.floor(next / columns) === Math.floor(cell / columns));
        const openingCount = openings[cell]!.toString(2).replaceAll(
          "0",
          "",
        ).length;
        return inside && openingCount < 3 && !connected.includes(next)
          ? [{ cell, next, direction }]
          : [];
      }),
    );
    if (joints.length === 0) {
      return createAnswerGrid(columns, rows, random);
    }
    const { cell, next, direction } = pickProblemValue(joints, random);
    openings[cell]! += 2 ** direction;
    openings[next]! += 2 ** ((direction + 2) % 4);
    connected.push(next);
  }
  const notations = openings.map((value) => notationByOpenings[value]);
  return parsePipePuzzleGrid(
    Array.from({ length: rows }, (_, row) =>
      notations.slice(row * columns, (row + 1) * columns).join(""),
    ),
  );
}

/**
 * 1マスを縦横3つずつの升に分け、口の向きの升を塗り、隣のマスと塗った升どうしが接していれば水が通るとみなして塗り広げる。
 */
function listWateredCellsByPainting({ board, turns }: Grid): boolean[] {
  const width = board.columns * 3;
  const painted = new Set<number>();
  function toSquare(cell: number, dx: number, dy: number): number {
    const x = (cell % board.columns) * 3 + 1 + dx;
    const y = Math.floor(cell / board.columns) * 3 + 1 + dy;
    return y * width + x;
  }
  board.pipes.forEach((kind, cell) => {
    painted.add(toSquare(cell, 0, 0));
    for (const opening of listPipeOpenings(kind, turns[cell]!)) {
      painted.add(
        {
          up: toSquare(cell, 0, -1),
          right: toSquare(cell, 1, 0),
          down: toSquare(cell, 0, 1),
          left: toSquare(cell, -1, 0),
        }[opening],
      );
    }
  });
  const wet = new Set<number>();
  const spreading = [toSquare(getPipePuzzleSourceCell(board), 0, 0)];
  while (spreading.length > 0) {
    const square = spreading.pop()!;
    if (!painted.has(square) || wet.has(square)) {
      continue;
    }
    wet.add(square);
    spreading.push(square - width, square + width);
    if (square % width > 0) {
      spreading.push(square - 1);
    }
    if (square % width < width - 1) {
      spreading.push(square + 1);
    }
  }
  return board.pipes.map((_, cell) => wet.has(toSquare(cell, 0, 0)));
}

function turnRandomPipes(
  { board, turns }: Grid,
  turnedRatio: number,
  random: ProblemRandom,
): Grid {
  return {
    board,
    turns: turns.map((turn, cell) =>
      random() < turnedRatio
        ? Math.floor(random() * countPipeTurns(board.pipes[cell]!))
        : turn,
    ),
  };
}

const random = createProblemSeededRandom("pipe-puzzle-rules");
const answers = (
  [
    [5, 5],
    [7, 9],
    [8, 10],
  ] as const
).flatMap(([columns, rows]) =>
  Array.from({ length: 10 }, () => createAnswerGrid(columns, rows, random)),
);

function turnAnswers(turnedRatio: number): Grid[] {
  return answers.map((answer) => turnRandomPipes(answer, turnedRatio, random));
}

describe("listPipePuzzleWaterSteps", () => {
  const grids = [
    // 真ん中の曲がりは上と右に開くが、上のまっすぐは下に開いていない。
    [
      "両方の口が向き合ったパイプだけをたどる",
      parsePipePuzzleGrid(["┌─╴", "╵└─", "╶─╴"]),
      [null, null, null, null, 0, 1, null, null, null],
    ],
    [
      "盤面の端の口から、向かいの端へ水を流さない",
      parsePipePuzzleGrid(["──╶"]),
      [1, 0, null],
    ],
    [
      "輪になった所でも数え終え、近いほうの本数にする",
      parsePipePuzzleGrid(["┌┐╷", "└┤╵"]),
      [2, 1, null, 1, 0, null],
    ],
  ] as const;

  test.each(grids)("%sこと", (_, { board, turns }, expected) => {
    const steps = listPipePuzzleWaterSteps(board, turns);

    expect(steps).toEqual(expected);
  });

  const turnedGrids = [
    ["少しだけ回した", turnAnswers(0.1)],
    ["全部を無作為に回した", turnAnswers(1)],
  ] as const;

  test.each(turnedGrids)(
    "%s盤で、升に塗り分けて広げた結果と同じマスに水を届けること",
    (_, turned) => {
      const watered = turned.map(({ board, turns }) =>
        listPipePuzzleWaterSteps(board, turns).map((step) => step !== null),
      );

      expect(watered).toEqual(turned.map(listWateredCellsByPainting));
    },
  );
});

describe("listPipePuzzleWaterRoutes", () => {
  const { board, turns } = parsePipePuzzleGrid(["┌┬╷", "╵└╴"]);

  test("水の届いた行き止まりごとに、水の出る所からの道を並べ、届かない行き止まりは除くこと", () => {
    const routes = listPipePuzzleWaterRoutes(board, turns);

    expect(routes).toEqual([
      [4, 1, 0, 3],
      [4, 5],
    ]);
  });
});

describe("isPipePuzzleSolved", () => {
  const [{ board: answerBoard, turns: answerTurns }] = answers as [Grid];
  const singleTurnedAnswers = answerTurns.map((_, turnedCell) =>
    answerTurns.map((turn, cell) =>
      cell === turnedCell
        ? (turn + 1) % countPipeTurns(answerBoard.pipes[cell]!)
        : turn,
    ),
  );

  test("全部のマスをつないだ答えの向きで、解けたとみなすこと", () => {
    const solved = answers.map(({ board, turns }) =>
      isPipePuzzleSolved(board, turns),
    );

    expect(solved).toEqual(answers.map(() => true));
  });

  test("答えの向きから1本だけ回した盤を、解けたとみなさないこと", () => {
    const solved = singleTurnedAnswers.map((turns) =>
      isPipePuzzleSolved(answerBoard, turns),
    );

    expect(solved).toEqual(answerTurns.map(() => false));
  });
});
