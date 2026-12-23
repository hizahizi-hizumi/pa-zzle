import { countNumberSnakeAnswers } from "@/games/number-snake/problem/generation/exact-solver";
import {
  isNumberSnakeSolvableInOrder,
  measureNumberSnakeEntryRatio,
  type NumberSnakeReadingStep,
  traceNumberSnakeHumanSolve,
} from "@/games/number-snake/problem/generation/human-solver";
import { countNumberSnakeStrongLookaheads } from "@/games/number-snake/problem/generation/strong-solver";
import type {
  NumberSnakeProblem,
  NumberSnakeSolveWorkload,
} from "@/games/number-snake/problem/problem";
import type { NumberSnakeBoard } from "@/games/number-snake/puzzle/board";

export type NumberSnakeScale = {
  size: number;
  hiddenNumberCount: number;
  /** 続けて見えない数字の、いちばん長い並びの個数。 */
  longestHiddenRunLength: number;
};

/** 軽い読みから順に当てて解いたときの量。回数は、同じ読みで同時に決まる所をまとめて1回と数える。 */
export type NumberSnakeReadingFeatures = {
  /** 数字の側からは決まらず、マスに入る数字から決めた回数。 */
  cellReadingCount: number;
  /** 仮に置くとすぐ行き詰まることから決めた回数。 */
  immediateContradictionCount: number;
  /** 仮に置いた先をたどって決めた回数。 */
  lookaheadCount: number;
  /** 見つけにくい読みまで使っても、仮に置いた先をたどることになる回数。 */
  strongLookaheadCount: number;
  /** 先をたどる読みで、1つの候補を消すのに頭に置く数字の最大。仮の1つも数える。 */
  maximumHeldNumberCount: number;
  /** 先をたどる読みで、消す候補ごとに頭に置く数字の合計。 */
  heldNumberCount: number;
  /** 解き始めに、数字の読みとマスの読みを1回ずつ当てて決まる数字の割合。 */
  entryRatio: number;
  /** 仮に置く読みが要った所で残っていた候補の、1つの数字あたりの平均の最大。無ければ 0。 */
  widestCandidateCount: number;
};

export type NumberSnakeDifficultyAnalysis =
  | {
      status: "analyzed";
      scale: NumberSnakeScale;
      reading: NumberSnakeReadingFeatures;
      /** 1か最後の数字から、番号の順に置いていくだけで解けるか。 */
      solvableInOrder: boolean;
    }
  | {
      /** 消した候補を次の手詰まりまで覚えておかないと解けない。答えは1つか、上限までに確かめ切れていない。 */
      status: "unsupported";
    }
  | { status: "invalid" };

/** 読みで解けない盤面の、答えの数を確かめる局面の上限。届いたら、成り立たないとは決めず、評価できない問題とみなす。 */
const ANSWER_COUNT_NODE_LIMIT = 2_000;

function measureScale({ size, givens }: NumberSnakeBoard): NumberSnakeScale {
  const shownNumbers = givens
    .filter((number) => number !== null)
    .toSorted((left, right) => left - right);
  return {
    size,
    hiddenNumberCount: givens.length - shownNumbers.length,
    longestHiddenRunLength: Math.max(
      ...shownNumbers.map(
        (number, index) => (shownNumbers[index + 1] ?? number + 1) - number - 1,
      ),
    ),
  };
}

function measureReading(
  steps: readonly NumberSnakeReadingStep[],
  board: NumberSnakeBoard,
): NumberSnakeReadingFeatures {
  const lookaheads = steps.filter((step) => step.type === "lookahead");
  const immediates = steps.filter(
    (step) => step.type === "immediate-contradiction",
  );
  return {
    cellReadingCount: steps.filter(({ type }) => type === "cell-reading")
      .length,
    immediateContradictionCount: immediates.length,
    lookaheadCount: lookaheads.length,
    strongLookaheadCount:
      lookaheads.length > 0 ? countNumberSnakeStrongLookaheads(board) : 0,
    maximumHeldNumberCount: Math.max(
      0,
      ...lookaheads.map(({ heldNumbers }) => heldNumbers.maximum),
    ),
    heldNumberCount: lookaheads.reduce(
      (sum, { heldNumbers }) => sum + heldNumbers.total,
      0,
    ),
    entryRatio: measureNumberSnakeEntryRatio(board),
    widestCandidateCount: Math.max(
      0,
      ...[...immediates, ...lookaheads].map(
        ({ candidateCountPerNumber }) => candidateCountPerNumber,
      ),
    ),
  };
}

export function analyzeNumberSnakeDifficulty({
  board,
}: NumberSnakeProblem): NumberSnakeDifficultyAnalysis {
  const solve = traceNumberSnakeHumanSolve(board);
  switch (solve.status) {
    case "contradicted":
      return { status: "invalid" };
    case "stuck": {
      const { answerCount, completed } = countNumberSnakeAnswers(board, {
        answerLimit: 2,
        nodeLimit: ANSWER_COUNT_NODE_LIMIT,
      });
      const ambiguous = answerCount > 1 || (completed && answerCount === 0);
      return { status: ambiguous ? "invalid" : "unsupported" };
    }
    // 読みは、ほかに入れようの無い数字だけを置くので、解き切れた盤面の答えは1つに決まる。
    case "solved":
      return {
        status: "analyzed",
        scale: measureScale(board),
        reading: measureReading(solve.steps, board),
        solvableInOrder: isNumberSnakeSolvableInOrder(board),
      };
  }
}

export function createNumberSnakeSolveWorkload({
  scale: { hiddenNumberCount },
  reading: {
    cellReadingCount,
    immediateContradictionCount,
    lookaheadCount,
    heldNumberCount,
  },
}: Extract<
  NumberSnakeDifficultyAnalysis,
  { status: "analyzed" }
>): NumberSnakeSolveWorkload {
  return {
    hiddenNumberCount,
    cellReadingCount,
    immediateContradictionCount,
    lookaheadCount,
    heldNumberCount,
  };
}
