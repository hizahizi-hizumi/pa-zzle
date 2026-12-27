import {
  type AnswerPath,
  createMixedAnswerPath,
} from "@/games/number-snake/problem/generation/answer-path";
import type {
  PathCells,
  PathOrder,
  ReadingState,
} from "@/games/number-snake/problem/generation/basic-reading";
import {
  type CellGrid,
  createCellGrid,
  getCellMask,
  NO_CELLS,
} from "@/games/number-snake/problem/generation/cell-mask";
import { checkHiddenNumber } from "@/games/number-snake/problem/generation/exact-solver";
import {
  NUMBER_SNAKE_GENERATOR_VERSION,
  type NumberSnakeGenerationConditions,
  type NumberSnakeProblem,
  type NumberSnakeProblemIdentity,
} from "@/games/number-snake/problem/problem";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";

/** 数字を1つ隠すたびの、答えが1つのままかの確かめで調べる局面の上限。届いたら、その数字は隠さない。 */
const ANSWER_CHECK_NODE_LIMIT = 400;

/** 上限なしを、乱数の種の文字列に書くときの値。 */
const UNLIMITED_HIDDEN_RUN = 99;

/** 調査コードの種の書き方に含まれる、道を混ぜる回数（マス1つあたり）と、穴にするマスの割合。 */
const RESEARCH_SEED_MIXING_ROUNDS = 30;
const RESEARCH_SEED_HOLE_RATIO = 0;

export type NumberSnakeGenerationResult = {
  problem: NumberSnakeProblem;
  answerPath: AnswerPath;
  /** 答えが1つのままかの確かめを打ち切った回数と、調べた局面の合計。 */
  nodeLimitHitCount: number;
  nodeCount: number;
};

/** 問題集の全問がこの文字列からの乱数で決まるので、書き方を変えない。 */
function createRandomSeed({
  seed,
  conditions: { size, keepRatio, hiddenRunLimit },
}: NumberSnakeProblemIdentity): string {
  return [
    `${size}x${size}`,
    Math.round(keepRatio * 100),
    hiddenRunLimit ?? UNLIMITED_HIDDEN_RUN,
    RESEARCH_SEED_MIXING_ROUNDS,
    RESEARCH_SEED_HOLE_RATIO,
    seed,
  ].join(":");
}

/** `order` を隠したときに続く、見えない数字の個数。 */
function countHiddenRun(pathCells: PathCells, order: PathOrder): number {
  let before = order - 1;
  while (pathCells[before] === null) {
    before -= 1;
  }
  let after = order + 1;
  while (pathCells[after] === null) {
    after += 1;
  }
  return after - before - 1;
}

type HidingResult = {
  pathCells: PathCells;
  nodeLimitHitCount: number;
  nodeCount: number;
};

/** 答えが1つのまま、1と最後のほかの数字を乱数の順に隠す。 */
function hideNumbers(
  grid: CellGrid,
  answerPath: AnswerPath,
  { keepRatio, hiddenRunLimit }: NumberSnakeGenerationConditions,
  random: ProblemRandom,
): HidingResult {
  const cellCount = answerPath.length;
  const orders = shuffleProblemValues(
    Array.from({ length: cellCount - 2 }, (_, index) => index + 1),
    random,
  );
  let state: ReadingState = { pathCells: answerPath, emptyCells: NO_CELLS };
  let shownCount = cellCount;
  let nodeLimitHitCount = 0;
  let nodeCount = 0;
  for (const order of orders) {
    if (shownCount <= keepRatio * cellCount) {
      break;
    }
    if (
      hiddenRunLimit !== null &&
      countHiddenRun(state.pathCells, order) > hiddenRunLimit
    ) {
      continue;
    }
    const answerCell = getCellMask(grid, answerPath[order] ?? -1);
    const hiddenState: ReadingState = {
      pathCells: state.pathCells.with(order, null),
      emptyCells: state.emptyCells | answerCell,
    };
    const check = checkHiddenNumber(
      grid,
      hiddenState,
      order,
      answerCell,
      ANSWER_CHECK_NODE_LIMIT,
    );
    nodeCount += check.nodeCount;
    nodeLimitHitCount += check.result === "node-limit" ? 1 : 0;
    if (check.result === "unique") {
      state = hiddenState;
      shownCount -= 1;
    }
  }
  return { pathCells: state.pathCells, nodeLimitHitCount, nodeCount };
}

/** 答えの道を作り、答えが1つに決まるまま数字を隠す。難しさは見ない。 */
export function generateNumberSnakeProblem(
  identity: NumberSnakeProblemIdentity,
): NumberSnakeGenerationResult {
  if (identity.generatorVersion !== NUMBER_SNAKE_GENERATOR_VERSION) {
    throw new RangeError(
      `Unsupported Number Snake generator version: ${identity.generatorVersion}`,
    );
  }
  const { conditions } = identity;
  const { size } = conditions;
  const random = createProblemSeededRandom(createRandomSeed(identity));
  const answerPath = createMixedAnswerPath(size, random);
  const { pathCells, ...search } = hideNumbers(
    createCellGrid(size),
    answerPath,
    conditions,
    random,
  );
  const givens: (number | null)[] = Array(answerPath.length).fill(null);
  pathCells.forEach((cellIndex, order) => {
    if (cellIndex !== null) {
      givens[cellIndex] = order + 1;
    }
  });
  return { problem: { board: { size, givens } }, answerPath, ...search };
}
