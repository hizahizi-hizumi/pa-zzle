import {
  analyzeLoopPuzzleDifficulty,
  type LoopPuzzleDifficultyAnalysis,
} from "@/games/loop-puzzle/problem/difficulty-analysis";
import {
  type LoopPuzzleReadingSkill,
  patternReadings,
  smallLoopReadings,
  solveUniqueLoopPuzzle,
} from "@/games/loop-puzzle/problem/generation/human-solver";
import { createLoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";
import {
  LOOP_PUZZLE_GENERATOR_VERSION,
  type LoopPuzzleClueRemovalCheck,
  type LoopPuzzleIdentifiedProblem,
  type LoopPuzzleProblemIdentity,
} from "@/games/loop-puzzle/problem/problem";
import type {
  LoopPuzzleBoard,
  LoopPuzzleClue,
} from "@/games/loop-puzzle/puzzle/board";
import {
  type LoopPuzzleGrid,
  listLoopPuzzleCellEdges,
} from "@/games/loop-puzzle/puzzle/grid";
import { createLoopPuzzleEnclosingLines } from "@/games/loop-puzzle/puzzle/loop";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";

export type LoopPuzzleGenerationResult =
  | (LoopPuzzleIdentifiedProblem & {
      status: "generated";
      difficultyAnalysis: LoopPuzzleDifficultyAnalysis;
    })
  | { status: "rejected"; reason: "unsolvable-with-all-clues" };

const skillByClueRemovalCheck = {
  "clue-and-dot": { readings: smallLoopReadings, lookaheadDepth: 0 },
  "clue-dot-and-loop": {
    readings: ["small-loop", "loop"],
    lookaheadDepth: 0,
  },
  corner: { readings: ["small-loop", "corner"], lookaheadDepth: 0 },
  loop: { readings: patternReadings, lookaheadDepth: 0 },
  "two-steps": { readings: patternReadings, lookaheadDepth: 2 },
  "four-steps": { readings: patternReadings, lookaheadDepth: 4 },
} as const satisfies Record<LoopPuzzleClueRemovalCheck, LoopPuzzleReadingSkill>;

const maximumFailureCount = 4_000;
/** 2つ以上の辺で接するマスを見送る割合。輪が太い塊にならず、入り組んだ形になる。 */
const thickeningSkipRatio = 0.75;

/** まわりの8マスを、左上から右回りに並べる。奇数番目が辺で接するマス。 */
const surroundingOffsets = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
  [1, 0],
  [1, -1],
  [0, -1],
] as const;

/** 囲むマスを、囲む側も囲まない側も一続きのまま、1マスずつ増やす。 */
function growEnclosedCells(
  { columns, rows }: LoopPuzzleGrid,
  enclosedRatio: number,
  random: ProblemRandom,
): Set<number> {
  function pickCell() {
    return {
      row: Math.floor(random() * rows),
      column: Math.floor(random() * columns),
    };
  }
  const first = pickCell();
  const enclosed = new Set([first.row * columns + first.column]);
  const targetCount = Math.round(columns * rows * enclosedRatio);
  let failureCount = 0;
  while (enclosed.size < targetCount && failureCount < maximumFailureCount) {
    const { row, column } = pickCell();
    const cell = row * columns + column;
    const surroundings = surroundingOffsets.map(function isEnclosed([
      rowOffset,
      columnOffset,
    ]) {
      const otherRow = row + rowOffset;
      const otherColumn = column + columnOffset;
      return (
        otherRow >= 0 &&
        otherRow < rows &&
        otherColumn >= 0 &&
        otherColumn < columns &&
        enclosed.has(otherRow * columns + otherColumn)
      );
    });
    const touchingCount = surroundings.filter(
      (isEnclosed, index) => isEnclosed && index % 2 === 1,
    ).length;
    const switchCount = surroundings.filter(
      (isEnclosed, index) => isEnclosed !== surroundings.at(index - 1),
    ).length;
    if (
      enclosed.has(cell) ||
      touchingCount === 0 ||
      switchCount !== 2 ||
      (touchingCount >= 2 && random() < thickeningSkipRatio)
    ) {
      failureCount += 1;
      continue;
    }
    enclosed.add(cell);
  }
  return enclosed;
}

function numberAllCells(
  grid: LoopPuzzleGrid,
  enclosedCells: ReadonlySet<number>,
): LoopPuzzleBoard {
  const lines = createLoopPuzzleEnclosingLines(grid, [...enclosedCells]);
  return {
    ...grid,
    clues: Array.from(
      { length: grid.columns * grid.rows },
      (_, cell) =>
        listLoopPuzzleCellEdges(grid, cell).filter(
          (edge) => lines[edge] === "line",
        ).length as LoopPuzzleClue,
    ),
  };
}

function isUniquelySolvable(
  board: LoopPuzzleBoard,
  skill: LoopPuzzleReadingSkill,
): boolean {
  return (
    solveUniqueLoopPuzzle(createLoopPuzzleReadingBoard(board), skill) !== null
  );
}

/** 数字を無作為の順に外し、外した後も `skill` の読みだけで解けて答えが1つのときだけ外したままにする。目安の割合まで減ったら止める。 */
function removeClues(
  board: LoopPuzzleBoard,
  skill: LoopPuzzleReadingSkill,
  clueRatio: number,
  random: ProblemRandom,
): LoopPuzzleBoard {
  const cellCount = board.clues.length;
  const targetCount = Math.ceil(clueRatio * cellCount);
  let clues = board.clues;
  let clueCount = cellCount;
  for (const cell of shuffleProblemValues([...clues.keys()], random)) {
    if (clueCount <= targetCount) {
      break;
    }
    const removed = clues.with(cell, null);
    if (isUniquelySolvable({ ...board, clues: removed }, skill)) {
      clues = removed;
      clueCount -= 1;
    }
  }
  return { ...board, clues };
}

/** 難易度は指定できない。問題集の生成スクリプトが、できた問題を分類して各難易度へ振り分ける。 */
export function generateLoopPuzzleProblem(
  identity: LoopPuzzleProblemIdentity,
): LoopPuzzleGenerationResult {
  if (identity.generatorVersion !== LOOP_PUZZLE_GENERATOR_VERSION) {
    throw new Error(
      `Unsupported loop puzzle generator version: ${identity.generatorVersion}`,
    );
  }
  const { columns, rows, enclosedRatio, clueRemovalCheck, clueRatio } =
    identity.conditions;
  const grid = { columns, rows };
  const random = createProblemSeededRandom(`loop-puzzle:${identity.seed}`);
  const skill = skillByClueRemovalCheck[clueRemovalCheck];
  const numbered = numberAllCells(
    grid,
    growEnclosedCells(grid, enclosedRatio, random),
  );
  if (!isUniquelySolvable(numbered, skill)) {
    return { status: "rejected", reason: "unsolvable-with-all-clues" };
  }
  const problem = { board: removeClues(numbered, skill, clueRatio, random) };
  return {
    status: "generated",
    problem,
    identity,
    difficultyAnalysis: analyzeLoopPuzzleDifficulty(problem),
  };
}
