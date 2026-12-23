import {
  countEdges,
  countSharedEdges,
  createEdgeSet,
  hasAnyEdge,
} from "@/games/pearl-loop/problem/generation/edge-set";
import { countPearlLoopSolutions } from "@/games/pearl-loop/problem/generation/exact-solver";
import {
  countUndecidedThreads,
  expertHeadReadings,
  expertReadings,
  findSolutionByReading,
  type KnownReadings,
  listLookaheadStages,
  measureHeadLookahead,
  measureLookaheadDepth,
  measureLuckyGuessRatio,
  type ReadingStall,
  readThrough,
} from "@/games/pearl-loop/problem/generation/human-solver";
import {
  createReadingBoard,
  type ReadingBoard,
} from "@/games/pearl-loop/problem/generation/reading-board";
import {
  addPackedEdges,
  createReadingState,
  findCommonEdges,
} from "@/games/pearl-loop/problem/generation/reading-state";
import { roundRatio } from "@/games/pearl-loop/problem/generation/rounding";
import type {
  PearlLoopProblem,
  PearlLoopSolveWorkload,
} from "@/games/pearl-loop/problem/problem";

/** 推理で解けるとみなす先読みの深さの上限。これより先は、頭の中で決まる境目が中央で20本を超える。 */
export const MAXIMUM_REASONED_DEPTH = 4;

const noviceReadings = ["loop", "pair"] as const satisfies KnownReadings;
const expertReadingsWithoutPair = [
  "loop",
  "pocket",
  "side",
  "white-diagonal",
  "region",
] as const satisfies KnownReadings;

/**
 * - `threadCount`: 答えの輪の糸の数。
 * - `pearlDensity`: 真珠の数 ÷ 輪の糸の数。
 */
export type PearlLoopScaleFeatures = {
  threadCount: number;
  pearlCount: number;
  blackPearlCount: number;
  pearlDensity: number;
};

/**
 * `…Remainder` は、先読みを使わず、その読みだけで進めたときに、決まらずに残る答えの糸の割合。
 * - `basicRemainder`: 真珠1つずつの基本の読みだけ。
 * - `loopRemainder`・`pairRemainder`・`noviceRemainder`: 輪を早く閉じない読み、真珠の見比べ、その両方を足す。
 * - `expertRemainder`・`expertWithoutPairRemainder`: 慣れた人の読みの全部と、そこから真珠の見比べと連なりを除いたもの。
 *
 * `…Depth` は、解き切るのに要る先読みの深さ。調べる深さの上限までに解けなければ無限大。
 * - `noviceDepth`・`expertDepth`: 輪と見比べだけを知る人と、慣れた人の読みを全部知る人。
 * - `loopOnlyDepth`: 輪を早く閉じない読みだけを知る人。
 * - `loopBlindDepth`: 輪と見比べだけを知り、仮に決めた先では輪が閉じることを見ない人。
 * - `headDepth`・`headStageCount`: 仮に決めた先でも読みを使う慣れた人の深さと、先読みをし直す回数。
 *
 * - `entryRatio`: 真珠を1つずつ見ただけで決まる糸の割合。
 * - `openingPearlRatio`: 見ただけで糸が決まる真珠の割合。
 * - `stageCount`: 慣れた人が、言えることを全部いちどに見つけても、先読みをし直す回数。見つける順で変わらない。
 * - `heldEdgeCount`: 段ごとの、頭の中で決まる境目の数の最小のうち、最大の段。
 * - `usefulGuessRatio`: 段ごとの、行き詰まる仮置き ÷ 決まっていない境目のうち、最小の段。小さいほど見つけにくい。
 * - `luckyGuessRatio`: 慣れた人が止まった所で、答えの糸を1本当てるだけで終わる割合。
 * - `roundCount`: 慣れた人の道筋で、基本の読みを進めた回の数。
 */
export type PearlLoopReadingFeatures = {
  basicRemainder: number;
  loopRemainder: number;
  pairRemainder: number;
  noviceRemainder: number;
  expertRemainder: number;
  expertWithoutPairRemainder: number;
  loopOnlyDepth: number;
  noviceDepth: number;
  expertDepth: number;
  loopBlindDepth: number;
  headDepth: number;
  headStageCount: number;
  entryRatio: number;
  openingPearlRatio: number;
  stageCount: number;
  heldEdgeCount: number;
  usefulGuessRatio: number;
  luckyGuessRatio: number;
  roundCount: number;
};

/**
 * - `invalid`: 答えが無いか、2つ以上ある。
 * - `unsupported`: 答えは1つだが、読むモデルの読みと先読みでは解けない。
 * - `analyzed`: `stalls` は、慣れた人の道筋で基本の読みが止まった所の並び。使う順で変わるので、分類には使わない。
 */
export type PearlLoopDifficultyAnalysis =
  | { status: "invalid" }
  | { status: "unsupported" }
  | {
      status: "analyzed";
      scale: PearlLoopScaleFeatures;
      reading: PearlLoopReadingFeatures;
      stalls: readonly ReadingStall[];
    };

function measureEntry(
  board: ReadingBoard,
  solution: ReturnType<typeof createEdgeSet>,
): Pick<PearlLoopReadingFeatures, "entryRatio" | "openingPearlRatio"> {
  const { pearlCells } = board;
  const { passages } = createReadingState(board);
  const threads = createEdgeSet();
  const crosses = createEdgeSet();
  const openingPearls = pearlCells.filter(function decidesThread(cell) {
    const ownThreads = createEdgeSet();
    addPackedEdges(
      board,
      cell,
      findCommonEdges(board, cell, passages[cell]!),
      ownThreads,
      crosses,
    );
    for (let word = 0; word < threads.length; word += 1) {
      threads[word]! |= ownThreads[word]!;
    }
    return hasAnyEdge(ownThreads);
  });
  return {
    entryRatio: roundRatio(
      countSharedEdges(threads, solution) / countEdges(solution),
    ),
    openingPearlRatio: roundRatio(openingPearls.length / pearlCells.length),
  };
}

function measureStages(
  board: ReadingBoard,
  expertDepth: number,
): Pick<
  PearlLoopReadingFeatures,
  "stageCount" | "heldEdgeCount" | "usefulGuessRatio"
> {
  const stages =
    expertDepth <= MAXIMUM_REASONED_DEPTH
      ? listLookaheadStages(board, expertReadings, MAXIMUM_REASONED_DEPTH)
      : null;
  return stages === null
    ? {
        stageCount: Number.POSITIVE_INFINITY,
        heldEdgeCount: 0,
        usefulGuessRatio: 0,
      }
    : {
        stageCount: stages.length,
        heldEdgeCount: Math.max(
          0,
          ...stages.map(({ heldEdgeCount }) => heldEdgeCount),
        ),
        usefulGuessRatio:
          stages.length === 0
            ? 1
            : roundRatio(
                Math.min(
                  ...stages.map(
                    ({ usefulCount, undecidedCount }) =>
                      usefulCount / undecidedCount,
                  ),
                ),
              ),
      };
}

function traceExpertReading(
  board: ReadingBoard,
  expertDepth: number,
): { roundCount: number; stalls: ReadingStall[] } {
  const stalls: ReadingStall[] = [];
  const state = createReadingState(board);
  readThrough(state, expertReadings, {
    lookaheadDepth: expertDepth,
    onStall: (stall) => stalls.push(stall),
  });
  return { roundCount: state.roundCount, stalls };
}

export function analyzePearlLoopDifficulty({
  board: puzzleBoard,
}: PearlLoopProblem): PearlLoopDifficultyAnalysis {
  if (countPearlLoopSolutions(puzzleBoard) !== 1) {
    return { status: "invalid" };
  }
  const board = createReadingBoard(puzzleBoard);
  const expertDepth = measureLookaheadDepth(board, expertReadings);
  const solution = expertDepth === null ? null : findSolutionByReading(board);
  if (expertDepth === null || solution === null) {
    return { status: "unsupported" };
  }

  const threadCount = countEdges(solution);
  const pearlCount = board.pearlCells.length;
  function measureRemainder(known: KnownReadings): number {
    return roundRatio(
      countUndecidedThreads(board, solution!, known) / threadCount,
    );
  }
  function measureDepth(known: KnownReadings, seesLoopAhead = true): number {
    return (
      measureLookaheadDepth(board, known, seesLoopAhead) ??
      Number.POSITIVE_INFINITY
    );
  }
  const head = measureHeadLookahead(board, expertReadings, expertHeadReadings);
  const { roundCount, stalls } = traceExpertReading(board, expertDepth);
  return {
    status: "analyzed",
    scale: {
      threadCount,
      pearlCount,
      blackPearlCount: pearlCount - board.whitePearlCells.length,
      pearlDensity: roundRatio(pearlCount / threadCount),
    },
    reading: {
      basicRemainder: measureRemainder([]),
      loopRemainder: measureRemainder(["loop"]),
      pairRemainder: measureRemainder(["pair"]),
      noviceRemainder: measureRemainder(noviceReadings),
      expertRemainder: measureRemainder(expertReadings),
      expertWithoutPairRemainder: measureRemainder(expertReadingsWithoutPair),
      loopOnlyDepth: measureDepth(["loop"]),
      noviceDepth: measureDepth(noviceReadings),
      expertDepth,
      loopBlindDepth: measureDepth(noviceReadings, false),
      headDepth: head?.depth ?? Number.POSITIVE_INFINITY,
      headStageCount: head?.stageCount ?? Number.POSITIVE_INFINITY,
      ...measureEntry(board, solution),
      ...measureStages(board, expertDepth),
      luckyGuessRatio: roundRatio(
        measureLuckyGuessRatio(board, solution, expertReadings),
      ),
      roundCount,
    },
    stalls,
  };
}

export function createPearlLoopSolveWorkload({
  scale,
}: Extract<
  PearlLoopDifficultyAnalysis,
  { status: "analyzed" }
>): PearlLoopSolveWorkload {
  return { threadCount: scale.threadCount, pearlCount: scale.pearlCount };
}
