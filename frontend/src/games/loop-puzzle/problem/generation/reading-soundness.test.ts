import {
  CROSS,
  LINE,
  type LoopPuzzleReadingFindings,
  type LoopPuzzleReadingMarks,
} from "@/games/loop-puzzle/problem/generation/basic-reading";
import { readLoopPuzzleCorners } from "@/games/loop-puzzle/problem/generation/corner-reading";
import {
  readLoopPuzzleEarlyLoops,
  readLoopPuzzleLinkedCells,
} from "@/games/loop-puzzle/problem/generation/loop-reading";
import {
  createLoopPuzzleReadingBoard,
  type LoopPuzzleReadingBoard,
} from "@/games/loop-puzzle/problem/generation/reading-board";
import {
  readLoopPuzzleConnectedSides,
  readLoopPuzzleSides,
} from "@/games/loop-puzzle/problem/generation/side-reading";
import {
  createProblemSeededRandom,
  pickProblemValue,
} from "@/games/problem-seed";

const size = { columns: 3, rows: 3 };
const { grid } = createLoopPuzzleReadingBoard({
  ...size,
  clues: Array(9).fill(null),
});

/** 盤に描ける輪の全部。辺の番号ごとに、線か × かを持つ。 */
const allLoops: LoopPuzzleReadingMarks[] = Array.from(
  { length: 1 << grid.cellCount },
  (_, enclosed) =>
    Uint8Array.from(grid.sidesByEdge, ([first, second]) =>
      ((enclosed >> first) & 1) !== ((enclosed >> second) & 1) ? LINE : CROSS,
    ),
).filter(function isOneLoop(marks) {
  const lines = [...marks.keys()].filter((edge) => marks[edge] === LINE);
  const isLoopLike = grid.edgesByDot.every((edges) => {
    const count = edges.filter((edge) => marks[edge] === LINE).length;
    return count === 0 || count === 2;
  });
  const [first] = lines;
  if (first === undefined || !isLoopLike) {
    return false;
  }
  const reached = new Set([first]);
  for (const edge of reached) {
    for (const dot of grid.dotsByEdge[edge]!) {
      for (const next of grid.edgesByDot[dot]!) {
        if (marks[next] === LINE) {
          reached.add(next);
        }
      }
    }
  }
  return reached.size === lines.length;
});

function countLines(marks: LoopPuzzleReadingMarks, cell: number): number {
  return grid.units[cell]!.filter((edge) => marks[edge] === LINE).length;
}

/** 答えの1つから、数字と決まった辺をいくつか写した途中の盤面と、それに合う答えの全部。 */
function createPosition(random: () => number) {
  const loop = pickProblemValue(allLoops, random);
  // 4辺が全部線のマスには、このパズルに無い 4 を付けず、数字なしにする。
  const clues = Int8Array.from(
    { length: grid.cellCount },
    function clue(_, cell) {
      const count = countLines(loop, cell);
      return count <= 3 && random() < 0.5 ? count : -1;
    },
  );
  const share = random();
  const marks = loop.map((mark) => (random() < share ? mark : 0));
  const solutions = allLoops.filter(
    (candidate) =>
      clues.every(
        (clue, cell) => clue < 0 || countLines(candidate, cell) === clue,
      ) && marks.every((mark, edge) => mark === 0 || mark === candidate[edge]),
  );
  return { board: { grid, clues }, marks, solutions };
}

/** 線をたどる読みの前提（どの点にも線が2本までで、輪が閉じていない）を満たす盤面だけを使う。 */
const random = createProblemSeededRandom("loop-puzzle:reading-soundness");
const positions = Array.from({ length: 3000 }, () =>
  createPosition(random),
).filter(
  ({ marks, solutions }) =>
    !solutions.some(
      (solution) =>
        solution.filter((mark) => mark === LINE).length ===
        marks.filter((mark) => mark === LINE).length,
    ),
);

type Read = (
  board: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
) => LoopPuzzleReadingFindings | null;

describe("読みで決めた辺が、途中の盤面に合う答えの全部と食い違わないこと", () => {
  test.each<[string, Read]>([
    [
      "1マスを囲む輪",
      (board, marks) => ({
        lines: [],
        crosses: readLoopPuzzleLinkedCells(board, marks),
      }),
    ],
    [
      "輪を早く閉じない読み",
      function readEarlyLoops(board, marks) {
        const result = readLoopPuzzleEarlyLoops(board, marks);
        return {
          lines: [],
          crosses: result.status === "read" ? result.crosses : [],
        };
      },
    ],
    [
      "角の定石",
      (board, marks) => readLoopPuzzleCorners(board, marks, "neighbor"),
    ],
    [
      "斜めの連なり",
      (board, marks) => readLoopPuzzleCorners(board, marks, "chain"),
    ],
    ["内と外", (board, marks) => readLoopPuzzleSides(board, marks, true)],
    ["内と外のつながり", readLoopPuzzleConnectedSides],
  ])("%s", (_, read) => {
    const results = positions.map(({ board, marks, solutions }) => ({
      findings: read(board, marks),
      marks,
      solutions,
    }));

    const wrongCount = results.filter(
      ({ findings, solutions }) =>
        findings === null ||
        solutions.some(
          (solution) =>
            findings.lines.some((edge) => solution[edge] !== LINE) ||
            findings.crosses.some((edge) => solution[edge] !== CROSS),
        ),
    ).length;
    const helpfulCount = results.filter(({ findings, marks }) =>
      [...(findings?.lines ?? []), ...(findings?.crosses ?? [])].some(
        (edge) => marks[edge] === 0,
      ),
    ).length;
    expect(wrongCount).toBe(0);
    expect(helpfulCount).toBeGreaterThan(10);
  });
});
