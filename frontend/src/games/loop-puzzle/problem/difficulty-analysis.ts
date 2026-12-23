import {
  applyLoopPuzzleBasicReading,
  CROSS,
  countAllMarks,
  countMarks,
  LINE,
  type LoopPuzzleReadingMarks,
  UNDECIDED,
} from "@/games/loop-puzzle/problem/generation/basic-reading";
import {
  closeLoopPuzzleReading,
  expertReadings,
  LOOP_PUZZLE_MAXIMUM_LOOKAHEAD_DEPTH,
  type LoopPuzzleReadingKind,
  type LoopPuzzleReadingSkill,
  type LoopPuzzleStall,
  patternReadings,
  smallLoopReadings,
  solveUniqueLoopPuzzle,
  traceLoopPuzzleHumanSolve,
} from "@/games/loop-puzzle/problem/generation/human-solver";
import { countLoopPuzzleLoops } from "@/games/loop-puzzle/problem/generation/loop-counter";
import {
  createLoopPuzzleReadingBoard,
  type LoopPuzzleReadingBoard,
} from "@/games/loop-puzzle/problem/generation/reading-board";
import type {
  LoopPuzzleProblem,
  LoopPuzzleSolveWorkload,
} from "@/games/loop-puzzle/problem/problem";
import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";

/** `lineCount` は、答えの輪の線の数。`clueShare` は、数字のあるマスの割合。 */
export type LoopPuzzleScaleFeatures = {
  columns: number;
  rows: number;
  clueCount: number;
  clueShare: number;
  zeroCount: number;
  threeCount: number;
  lineCount: number;
};

/**
 * 決まった読みだけで進めたとき、決まらずに残る答えの線の数。0 なら、その読みだけで解ける。
 * どれも、数字と点の読みと、1マスを囲むだけの輪を閉じない読みは使う（`clue` は数字だけ）。
 * - `clue`: 数字だけ。残りは、点を通る線のつながりを読まないと決まらない線。
 * - `basic`: 数字と点。
 * - `corner`: 角の定石を足す。残りは、輪の読みが要る線。
 * - `loop`: 輪の読みを足す。残りは、角の定石が要る線。
 * - `pattern`: 角の定石と輪の読みを足す。残りは、先読みが要る線。
 * - `patternWithOneStep` / `patternWithTwoSteps`: 1手先・2手先までの先読みも足す。
 * - `expert` / `expertWithTwoSteps`: 内と外の読みと斜めの連なりも知っている人の残り。
 */
export type LoopPuzzleRemainingLines = {
  clue: number;
  basic: number;
  corner: number;
  loop: number;
  pattern: number;
  patternWithOneStep: number;
  patternWithTwoSteps: number;
  expert: number;
  expertWithTwoSteps: number;
};

/**
 * 解くのに要る先読みの深さ。先読みが要らなければ 0、調べる上限まででは解けなければ無限大。
 * - `pattern`: 角の定石と輪の読みを知っている人。
 * - `expert`: 内と外の読みと斜めの連なりも知っている人。
 * - `novice`: どの定石も輪の読みも知らず、先読みだけで解く人。
 * - `patternWithCorners` / `expertWithCorners`: 仮に決めた後にも角の定石を使う人。
 */
export type LoopPuzzleLookaheadDepths = {
  pattern: number;
  expert: number;
  novice: number;
  patternWithCorners: number;
  expertWithCorners: number;
};

/**
 * `entryRatio` は、最初の1回の基本の読みで決まる辺の割合。`stalls` は、浅い読みから使って解いたときの手詰まり。
 * `combinedLookaheadCount` は、行き詰まる仮置きを深さを問わず同時に当てて解いたときの、先読みの手詰まりの回数。
 */
export type LoopPuzzleReadingFeatures = {
  remainingLines: LoopPuzzleRemainingLines;
  lookaheadDepths: LoopPuzzleLookaheadDepths;
  entryRatio: number;
  basicRoundCount: number;
  stalls: readonly LoopPuzzleStall[];
  combinedLookaheadCount: number;
};

/**
 * - `invalid`: 答えが無いか、2つ以上ある。
 * - `unsupported`: 答えは1つだが、読むモデルが調べる上限まで読んでも解けない。
 * - `analyzed`: 読むモデルで解けた。
 */
export type LoopPuzzleDifficultyAnalysis =
  | { status: "invalid" }
  | { status: "unsupported" }
  | {
      status: "analyzed";
      scale: LoopPuzzleScaleFeatures;
      reading: LoopPuzzleReadingFeatures;
    };

/** 仮に決めた後にも角の定石を使う人の深さを調べる上限。どのレベルにも入らない深さの盤面では、使わない人の深さで代える。 */
const maximumDepthWithCorners = 4;

function countCluesOnlyRemainder(
  { grid, clues }: LoopPuzzleReadingBoard,
  solution: LoopPuzzleReadingMarks,
): number {
  const marks: LoopPuzzleReadingMarks = new Uint8Array(grid.edgeCount);
  let changed = true;
  while (changed) {
    changed = false;
    clues.forEach((clue, cell) => {
      const edges = grid.units[cell]!;
      const undecided = edges.filter((edge) => marks[edge] === UNDECIDED);
      const lineCount = countMarks(marks, edges, LINE);
      if (clue < 0 || undecided.length === 0) {
        return;
      }
      const mark =
        lineCount === clue
          ? CROSS
          : lineCount + undecided.length === clue
            ? LINE
            : null;
      if (mark !== null) {
        for (const edge of undecided) {
          marks[edge] = mark;
        }
        changed = true;
      }
    });
  }
  return countAllMarks(solution, LINE) - countAllMarks(marks, LINE);
}

function countClue({ clues }: LoopPuzzleBoard, target: number): number {
  return clues.filter((clue) => clue === target).length;
}

export function analyzeLoopPuzzleBoard(
  board: LoopPuzzleBoard,
): LoopPuzzleDifficultyAnalysis {
  const readingBoard = createLoopPuzzleReadingBoard(board);
  const solution = solveUniqueLoopPuzzle(readingBoard, {
    readings: expertReadings,
    lookaheadDepth: LOOP_PUZZLE_MAXIMUM_LOOKAHEAD_DEPTH,
  });
  if (solution === null) {
    return countLoopPuzzleLoops(board).solutionCount === 1
      ? { status: "unsupported" }
      : { status: "invalid" };
  }

  const lineCount = countAllMarks(solution, LINE);
  function countRemaining(
    readings: readonly LoopPuzzleReadingKind[],
    lookaheadDepth = 0,
  ): number {
    const { status, marks } = closeLoopPuzzleReading(readingBoard, {
      readings,
      lookaheadDepth,
    });
    return status === "solved" ? 0 : lineCount - countAllMarks(marks, LINE);
  }
  function findRequiredDepth(
    readings: readonly LoopPuzzleReadingKind[],
    skill: Pick<LoopPuzzleReadingSkill, "lookaheadReading"> = {},
    maximumDepth = LOOP_PUZZLE_MAXIMUM_LOOKAHEAD_DEPTH,
  ): number {
    for (let depth = 0; depth <= maximumDepth; depth += 1) {
      const { status } = closeLoopPuzzleReading(readingBoard, {
        ...skill,
        readings,
        lookaheadDepth: depth,
      });
      if (status === "solved") {
        return depth;
      }
    }
    return Number.POSITIVE_INFINITY;
  }

  const patternDepth = findRequiredDepth(patternReadings);
  const expertDepth = findRequiredDepth(expertReadings);
  const measuresWithCorners =
    patternDepth > 0 && patternDepth <= maximumDepthWithCorners;
  function findDepthWithCorners(
    readings: readonly LoopPuzzleReadingKind[],
  ): number {
    return findRequiredDepth(
      readings,
      { lookaheadReading: "corner" },
      maximumDepthWithCorners,
    );
  }

  const traceSkill = {
    readings: Number.isFinite(patternDepth) ? patternReadings : expertReadings,
    lookaheadDepth: LOOP_PUZZLE_MAXIMUM_LOOKAHEAD_DEPTH,
  };
  const { stalls, basicRoundCount } = traceLoopPuzzleHumanSolve(
    readingBoard,
    traceSkill,
  );
  const combinedLookaheadCount =
    patternDepth === 0
      ? 0
      : countLoopPuzzleStalls(
          traceLoopPuzzleHumanSolve(readingBoard, traceSkill, "all").stalls,
          "lookahead",
        );
  const entry = applyLoopPuzzleBasicReading(
    readingBoard,
    new Uint8Array(readingBoard.grid.edgeCount),
    undefined,
    1,
  );
  const cellCount = board.clues.length;
  const clueCount = board.clues.filter((clue) => clue !== null).length;
  return {
    status: "analyzed",
    scale: {
      columns: board.columns,
      rows: board.rows,
      clueCount,
      clueShare: clueCount / cellCount,
      zeroCount: countClue(board, 0),
      threeCount: countClue(board, 3),
      lineCount,
    },
    reading: {
      remainingLines: {
        clue: countCluesOnlyRemainder(readingBoard, solution),
        basic: countRemaining(smallLoopReadings),
        corner: countRemaining(["small-loop", "corner"]),
        loop: countRemaining(["small-loop", "loop"]),
        pattern: countRemaining(patternReadings),
        patternWithOneStep: countRemaining(patternReadings, 1),
        patternWithTwoSteps: countRemaining(patternReadings, 2),
        expert: countRemaining(expertReadings),
        expertWithTwoSteps: countRemaining(expertReadings, 2),
      },
      lookaheadDepths: {
        pattern: patternDepth,
        expert: expertDepth,
        novice: findRequiredDepth(smallLoopReadings),
        patternWithCorners: measuresWithCorners
          ? findDepthWithCorners(patternReadings)
          : patternDepth,
        expertWithCorners: measuresWithCorners
          ? findDepthWithCorners(expertReadings)
          : expertDepth,
      },
      entryRatio: entry.newlyDecidedCount / readingBoard.grid.edgeCount,
      basicRoundCount,
      stalls,
      combinedLookaheadCount,
    },
  };
}

export function analyzeLoopPuzzleDifficulty({
  board,
}: LoopPuzzleProblem): LoopPuzzleDifficultyAnalysis {
  return analyzeLoopPuzzleBoard(board);
}

export function countLoopPuzzleStalls(
  stalls: readonly LoopPuzzleStall[],
  ...kinds: readonly LoopPuzzleStall["kind"][]
): number {
  return stalls.filter(({ kind }) => kinds.includes(kind)).length;
}

export function createLoopPuzzleSolveWorkload({
  scale,
  reading,
}: Extract<
  LoopPuzzleDifficultyAnalysis,
  { status: "analyzed" }
>): LoopPuzzleSolveWorkload {
  const lookaheadStallCount = countLoopPuzzleStalls(
    reading.stalls,
    "lookahead",
  );
  return {
    lineCount: scale.lineCount,
    basicStallCount: reading.stalls.length - lookaheadStallCount,
    lookaheadStallCount,
  };
}
