import {
  type PearlLoopDifficulty,
  pearlLoopLevelCombinations,
} from "@/games/pearl-loop/difficulty";
import { countEdges } from "@/games/pearl-loop/problem/generation/edge-set";
import {
  expertHeadReadings,
  expertReadings,
  type KnownReadings,
  measureHeadLookahead,
  measureLuckyGuessRatio,
  type ReadingOptions,
  readThrough,
} from "@/games/pearl-loop/problem/generation/human-solver";
import {
  createReadingBoard,
  type ReadingBoard,
} from "@/games/pearl-loop/problem/generation/reading-board";
import { createReadingState } from "@/games/pearl-loop/problem/generation/reading-state";
import { roundRatio } from "@/games/pearl-loop/problem/generation/rounding";
import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";

const noviceReadings = ["loop", "pair"] as const satisfies KnownReadings;
const expertReadingsWithoutPair = expertReadings.filter(
  (reading) => reading !== "pair" && reading !== "chain",
);

function read(
  board: ReadingBoard,
  known: KnownReadings,
  options?: ReadingOptions,
) {
  const state = createReadingState(board);
  return { solved: readThrough(state, known, options) === "solved", state };
}

/** 慣れた人に先読みが要り、真珠の見比べも要る盤面のうち、レベル 4 か 5 の先読みの深さと当て推量の割合に収まりうるか。 */
function canNeedLookahead(board: ReadingBoard, difficulty: "4" | "5"): boolean {
  const expert = read(board, expertReadings);
  const withoutPair = read(board, expertReadingsWithoutPair);
  if (
    expert.solved ||
    countEdges(withoutPair.state.threads) === countEdges(expert.state.threads)
  ) {
    return false;
  }
  const novice =
    difficulty === "4"
      ? read(board, noviceReadings, {
          lookaheadDepth: 2,
          seesLoopAhead: false,
        })
      : read(board, noviceReadings, { lookaheadDepth: 4 });
  if (!novice.solved) {
    return false;
  }
  const { luckyGuessRatio, headDepth } = pearlLoopLevelCombinations[difficulty];
  const isLucky =
    roundRatio(
      measureLuckyGuessRatio(board, novice.state.threads, expertReadings),
    ) > luckyGuessRatio.maximum;
  if (difficulty === "4") {
    return (
      !isLucky && !read(board, expertReadings, { lookaheadDepth: 1 }).solved
    );
  }
  if (isLucky || read(board, noviceReadings, { lookaheadDepth: 2 }).solved) {
    return false;
  }
  const head = measureHeadLookahead(board, expertReadings, expertHeadReadings);
  return head === null || head.depth >= headDepth.minimum;
}

/**
 * そのレベルに当たりえない盤面を、軽い読みだけで見分ける。答えが1つの盤面だけを渡す。
 * 上のレベルでは候補の8割以上が当たらないので、難易度の分析をする前に落とすために使う。真でも、当たるとは限らない。
 */
export function canReachPearlLoopDifficulty(
  puzzleBoard: PearlLoopBoard,
  difficulty: PearlLoopDifficulty,
): boolean {
  const board = createReadingBoard(puzzleBoard);
  switch (difficulty) {
    case "1":
      return read(board, ["loop"]).solved;
    case "2":
    case "3":
      return (
        read(board, noviceReadings).solved && !read(board, ["loop"]).solved
      );
    default:
      return canNeedLookahead(board, difficulty);
  }
}
