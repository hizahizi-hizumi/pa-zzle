import { difficultyLevels } from "@/games/difficulty";
import { analyzeMatchstickDifficulty } from "@/games/matchstick/problem/difficulty-analysis";
import type { MatchstickSolveWorkload } from "@/games/matchstick/problem/problem";
import {
  listMatchstickPoolEntries,
  type MatchstickPooledProblem,
  type MatchstickProblemPoolEntry,
  toMatchstickPooledProblem,
} from "@/games/matchstick/problem/problem-pool";
import {
  hasMatchstickAt,
  listPlacedMatchsticks,
  type MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";
import { listMatchstickDestinations } from "@/games/matchstick/puzzle/moves";
import {
  calculateMatchstickPlayScore,
  MATCHSTICK_SPEED_INITIAL_RECOGNITION_MS,
  MATCHSTICK_SPEED_PER_CALCULATION_MS,
  MATCHSTICK_SPEED_PER_MOVE_MS,
  MATCHSTICK_SPEED_PER_UNFILTERED_CALCULATION_MS,
} from "@/games/matchstick/score";
import {
  createMatchstickSession,
  getMatchstickSessionResult,
  type MatchstickSession,
  moveMatchstickInSession,
  restartMatchstickSession,
} from "@/games/matchstick/session/session";
import { readToolOptions } from "../toolkit/options";
import { interpolatedQuantile, sortAscending } from "../toolkit/statistics";

const defaultFormulas = "12,2,5,0;8,2,3,0.7;12,2,4,1";

const usage = `Usage: bun run --cwd problem-pools analyze matchstick-score [options]

同梱の問題集で、解き方の違う人の点を製品のセッションと採点で求めて並べ、基準時間の式の候補を比べる。
かかる時間は人のプレイではなく、仮定から見積もった値（このファイルの referenceSeconds）。係数を決め直すときと、問題集を作り直した
ときに流す。

Options:
  --formulas <f;...>   比べる基準時間の式。1つは「式の把握,動かす棒1本,計算で確かめる式1つ,十の位で絞らない人の式1つ」の
                       秒数 (default: ${defaultFormulas})`;

const options = readToolOptions(usage, { values: ["formulas"] });

/** 人の時間の見積もり。実際のプレイを測った値ではない。 */
const referenceSeconds = {
  graspEquation: 5,
  calculate: 2.5,
  /** 十の位を見て、合うことの無い式を1つ捨てる時間。 */
  dismiss: 0.5,
  move: 1.5,
  /** 考え違いで外し、考え直す時間。 */
  reconsider: 8,
  /** 狙った隣の場所に置いてしまい、気づく時間。 */
  noticeSlip: 1,
  /** 読める式になる置き方を、計算せずに1つ試す時間。前に置いた棒を戻す手間も入る。 */
  tryEquation: 3,
  /** 覚えた答えの、始めの式を見る時間。 */
  recall: 2,
} as const;

type Move = { stick: MatchstickPlace; destination: MatchstickPlace };

type Problem = {
  pooled: MatchstickPooledProblem;
  answerMoves: readonly Move[];
  readableEquationCount: number;
};

type Play = {
  missCount: number;
  seconds: number;
  /** 外した後に盤面を戻し、始めから動かし直すか。 */
  restarts?: boolean;
};

type Player = { name: string; play: (problem: Problem) => Play };

function listAnswerMoves(
  [, answerEquation]: MatchstickProblemPoolEntry,
  { problem: { startBoard } }: MatchstickPooledProblem,
): Move[] {
  const answerBoard = createMatchstickBoard(answerEquation);
  const removed = listPlacedMatchsticks(startBoard).filter(
    (place) => !hasMatchstickAt(answerBoard, place),
  );
  const added = listPlacedMatchsticks(answerBoard).filter(
    (place) => !hasMatchstickAt(startBoard, place),
  );
  return removed.map((stick, index) => ({ stick, destination: added[index]! }));
}

function readProblem(entry: MatchstickProblemPoolEntry): Problem {
  const pooled = toMatchstickPooledProblem(entry);
  const analysis = analyzeMatchstickDifficulty(pooled.problem);
  if (analysis.status !== "analyzed") {
    throw new Error(`${entry[0]}: ${analysis.reason}`);
  }
  return {
    pooled,
    answerMoves: listAnswerMoves(entry, pooled),
    readableEquationCount: analysis.features.readableEquationCount,
  };
}

/** 十の位を見て絞り、見抜いて動かす人の時間。 */
function estimateInsightSeconds({
  moveLimit,
  calculationCount,
  unfilteredCalculationCount,
}: MatchstickSolveWorkload): number {
  return (
    referenceSeconds.graspEquation +
    calculationCount * referenceSeconds.calculate +
    (unfilteredCalculationCount - calculationCount) * referenceSeconds.dismiss +
    moveLimit * referenceSeconds.move
  );
}

/** 十の位で絞らずに、変わる字が少ない組から順に計算してから動かす人の時間。 */
function estimateUnfilteredSeconds({
  moveLimit,
  unfilteredCalculationCount,
}: MatchstickSolveWorkload): number {
  return (
    referenceSeconds.graspEquation +
    unfilteredCalculationCount * referenceSeconds.calculate +
    moveLimit * referenceSeconds.move
  );
}

function missAfterInsight(
  missCount: number,
  pace = 1,
  recoverySeconds: number = referenceSeconds.reconsider,
): (problem: Problem) => Play {
  return ({ pooled: { workload } }) => ({
    missCount,
    seconds:
      estimateInsightSeconds(workload) * pace +
      missCount * (recoverySeconds + referenceSeconds.move),
  });
}

/** 読める式を、でたらめな順に、同じ式を2度試さずに置いていく人。答えは平均して真ん中で当たる。 */
function tryReadableEquations({ readableEquationCount }: Problem): Play {
  const tryCount = Math.round((readableEquationCount + 1) / 2);
  return {
    missCount: tryCount - 1,
    seconds:
      referenceSeconds.graspEquation + tryCount * referenceSeconds.tryEquation,
  };
}

const players: readonly Player[] = [
  { name: "見抜いて速い（0.7倍）", play: missAfterInsight(0, 0.7) },
  { name: "見抜いて標準", play: missAfterInsight(0) },
  { name: "見抜いて遅い（1.7倍）", play: missAfterInsight(0, 1.7) },
  { name: "見抜いてとても遅い（3倍）", play: missAfterInsight(0, 3) },
  {
    name: "十の位で絞らずに見抜く",
    play: ({ pooled: { workload } }) => ({
      missCount: 0,
      seconds: estimateUnfilteredSeconds(workload),
    }),
  },
  ...[1, 2].map((count) => ({
    name: `標準で、置く場所を${count}回押し間違える`,
    play: missAfterInsight(count, 1, referenceSeconds.noticeSlip),
  })),
  ...[1, 2, 3, 4].map((count) => ({
    name: `標準で、${count}回考え違いをする`,
    play: missAfterInsight(count),
  })),
  {
    name: "標準で、2回考え違いをして、そのたびに盤面を戻す",
    play: (problem) => ({ ...missAfterInsight(2)(problem), restarts: true }),
  },
  {
    name: "速い人（0.7倍）が、4回考え違いをする",
    play: missAfterInsight(4, 0.7),
  },
  { name: "読める式を順に置いて試す", play: tryReadableEquations },
  {
    name: "覚えた答えをなぞる2回目",
    play: ({ answerMoves }) => ({
      missCount: 0,
      seconds:
        referenceSeconds.recall + answerMoves.length * referenceSeconds.move,
    }),
  },
];

function getMedian(values: readonly number[]): number {
  return interpolatedQuantile(sortAscending(values), 0.5);
}

/** 答えの最後の1本を、先に違う場所へ `missCount` 回置いてから、正しい場所へ置く。 */
function playSession(
  { pooled: { problem }, answerMoves }: Problem,
  { missCount, seconds, restarts = false }: Play,
): { elapsedMs: number; missedPlacementCount: number } {
  const clearedAt = seconds * 1000;
  const lastMove = answerMoves.at(-1)!;
  const leadingMoves = answerMoves.slice(0, -1);
  function move(session: MatchstickSession, { stick, destination }: Move) {
    return moveMatchstickInSession(session, stick, destination, clearedAt);
  }

  const started = leadingMoves.reduce(
    move,
    createMatchstickSession(problem, 0),
  );
  // 動かした棒のもとの場所に置くと外したことにならず、書き方の違う数字になって解けることもある。
  const wrongPlaces = listMatchstickDestinations(
    started.puzzleState,
    lastMove.stick,
  )
    .filter(
      (destination) =>
        move(started, { stick: lastMove.stick, destination })
          .missedPlacementCount > 0,
    )
    .slice(0, 2);
  let session = started;
  let lastStick = lastMove.stick;
  for (let count = 0; count < missCount; count += 1) {
    const destination = wrongPlaces[count % wrongPlaces.length]!;
    session = move(session, { stick: lastStick, destination });
    lastStick = destination;
    if (restarts) {
      session = leadingMoves.reduce(move, restartMatchstickSession(session));
      lastStick = lastMove.stick;
    }
  }
  const result = getMatchstickSessionResult(
    move(session, { stick: lastStick, destination: lastMove.destination }),
  );
  if (result === null || result.missedPlacementCount !== missCount) {
    throw new Error(`外した数が ${missCount} 回にならない`);
  }
  return result;
}

function printTable(
  header: readonly string[],
  rows: readonly (readonly string[])[],
): void {
  console.log(`| ${header.join(" | ")} |`);
  console.log(`|${header.map(() => "---|").join("")}`);
  for (const row of rows) {
    console.log(`| ${row.join(" | ")} |`);
  }
}

const levelLabels = difficultyLevels.map(({ id }) => `L${id}`);

function printPlayerTable(levels: readonly (readonly Problem[])[]): void {
  console.log(
    "## 解き方ごとの点（10/50/90 パーセンタイル。かっこは、外した数の中央値）",
  );
  printTable(
    ["解き方", ...levelLabels],
    players.map(({ name, play }) => [
      name,
      ...levels.map((level) => {
        const results = level.map((problem) => ({
          ...playSession(problem, play(problem)),
          workload: problem.pooled.workload,
        }));
        const scores = sortAscending(
          results.map((result) => calculateMatchstickPlayScore(result).total),
        );
        const [low, middle, high] = [0.1, 0.5, 0.9].map((ratio) =>
          interpolatedQuantile(scores, ratio).toFixed(0),
        );
        const missCount = getMedian(
          results.map(({ missedPlacementCount }) => missedPlacementCount),
        );
        return `${low}/${middle}/${high}（${missCount}）`;
      }),
    ]),
  );
}

/** 式の把握・動かす棒1本・計算で確かめる式1つ・十の位で絞らない人の式1つの秒数。 */
type Formula = readonly [number, number, number, number];

function readFormulas(): Formula[] {
  const adopted = [
    MATCHSTICK_SPEED_INITIAL_RECOGNITION_MS,
    MATCHSTICK_SPEED_PER_MOVE_MS,
    MATCHSTICK_SPEED_PER_CALCULATION_MS,
    MATCHSTICK_SPEED_PER_UNFILTERED_CALCULATION_MS,
  ].map((milliseconds) => milliseconds / 1000);
  const compared = (options.read("formulas") ?? defaultFormulas)
    .split(";")
    .map((text) => text.split(",").map(Number));
  return [adopted, ...compared].map((seconds) => {
    if (seconds.length !== 4 || !seconds.every(Number.isFinite)) {
      throw new RangeError(`--formulas の「${seconds}」は4つの数で書く`);
    }
    return seconds as unknown as Formula;
  });
}

function listFormulaTerms(
  [initial, perMove, perCalculation, perUnfiltered]: Formula,
  {
    moveLimit,
    calculationCount,
    unfilteredCalculationCount,
  }: MatchstickSolveWorkload,
): number[] {
  return [
    initial,
    perMove * moveLimit,
    perCalculation * calculationCount,
    perUnfiltered * unfilteredCalculationCount,
  ];
}

function printFormulaTable(levels: readonly (readonly Problem[])[]): void {
  console.log("\n## 基準時間の式の比べ（L1〜L5 の中央値。1行目が製品の式）");
  printTable(
    [
      "式（秒）",
      "基準時間（秒）",
      "基準 ÷ 絞って見抜く人の時間",
      "基準 ÷ 絞らずに見抜く人の時間",
      "いちばん大きい項の割合",
    ],
    readFormulas().map((formula) => {
      function describe(
        measure: (terms: readonly number[], problem: Problem) => number,
        digits: number,
      ): string {
        return levels
          .map((level) =>
            getMedian(
              level.map((problem) =>
                measure(
                  listFormulaTerms(formula, problem.pooled.workload),
                  problem,
                ),
              ),
            ).toFixed(digits),
          )
          .join(" / ");
      }
      function sum(terms: readonly number[]): number {
        return terms.reduce((total, term) => total + term, 0);
      }
      return [
        formula.join("・"),
        describe(sum, 0),
        describe(
          (terms, { pooled }) =>
            sum(terms) / estimateInsightSeconds(pooled.workload),
          2,
        ),
        describe(
          (terms, { pooled }) =>
            sum(terms) / estimateUnfilteredSeconds(pooled.workload),
          2,
        ),
        describe((terms) => Math.max(...terms) / sum(terms), 2),
      ];
    }),
  );
}

const levels = difficultyLevels.map(({ id }) =>
  listMatchstickPoolEntries(id).map(readProblem),
);
printPlayerTable(levels);
printFormulaTable(levels);
