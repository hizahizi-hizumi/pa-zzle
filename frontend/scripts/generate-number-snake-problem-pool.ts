import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { difficultyLevels } from "@/games/difficulty";
import {
  assessNumberSnakeDifficulty,
  getNumberSnakeCandidateConditions,
  type NumberSnakeDifficulty,
} from "@/games/number-snake/difficulty";
import {
  analyzeNumberSnakeDifficulty,
  createNumberSnakeSolveWorkload,
  type NumberSnakeDifficultyAnalysis,
} from "@/games/number-snake/problem/difficulty-analysis";
import {
  decodeNumberSnakeAnswerPath,
  decodeNumberSnakeProblem,
  encodeNumberSnakePath,
} from "@/games/number-snake/problem/encoded-path";
import { countNumberSnakeAnswers } from "@/games/number-snake/problem/generation/exact-solver";
import {
  type NumberSnakeReadingStep,
  traceNumberSnakeHumanSolve,
} from "@/games/number-snake/problem/generation/human-solver";
import {
  createNumberSnakeLikeness,
  createNumberSnakeSymmetryKey,
  isCloseNumberSnakeProblem,
  type NumberSnakeLikeness,
} from "@/games/number-snake/problem/generation/likeness";
import {
  playNumberSnakeByTrial,
  playNumberSnakeInOrder,
} from "@/games/number-snake/problem/generation/naive-solver";
import { generateNumberSnakeProblem } from "@/games/number-snake/problem/generator";
import {
  NUMBER_SNAKE_GENERATOR_VERSION,
  type NumberSnakeProblem,
  type NumberSnakeProblemIdentity,
} from "@/games/number-snake/problem/problem";
import {
  listNumberSnakePoolEntries,
  type NumberSnakeProblemPool,
  type NumberSnakeProblemPoolEntry,
  toNumberSnakePoolEntry,
  toNumberSnakePooledProblem,
  toNumberSnakePoolIdentity,
} from "@/games/number-snake/problem/problem-pool";
import { selectNumberSnakeProblemForDifficulty } from "@/games/number-snake/problem-selection";
import type { NumberSnakeBoard } from "@/games/number-snake/puzzle/board";
import { isNumberSnakeSolved } from "@/games/number-snake/puzzle/rules";
import { numberSnakeTutorial } from "@/games/number-snake/tutorial/tutorial";
import {
  createGoalFigure,
  fillFigures,
  linkFigures,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";
import { createProblemId } from "@/games/problem-id";
import { createProblemSeededRandom } from "@/games/problem-seed";

const defaultPerLevel = 300;

const usage = `Usage: bun run generate:number-snake-pool -- [options]

レベルごとに、そのレベルの盤面と数字の隠し方（getNumberSnakeCandidateConditions）を候補番号の順に巡回して候補を作り、
分析・分類する。候補番号の順で、そのレベルに分類された候補を採る。ただし、同じレベルでもう採った問題と、向きと番号の並びを
そろえて重ねると道か見えている数字がほとんど同じになる候補と、チュートリアルと遊び方で見せる盤面と同じ候補は除く。

Options:
  --per-level <n>    レベルごとの問題数 (default: ${defaultPerLevel})
  --verify           生成せず、同梱の問題集の全問を identity から作り直して同じ問題かを確かめ、盤面だけから答えの数・レベル・
                     作業の量を求め直し、重複と近い問題を全問の組から数え直す。分布・大きさ・選択時間も出す
  --naive <n>        --verify と一緒に使う。各レベル n 問に素朴な解き方を当てる`;

const outputPath = new URL(
  "../src/games/number-snake/problem/problem-pool.json",
  import.meta.url,
);

const levels = difficultyLevels.map(({ id }) => id);

type AnalyzedDifficulty = Extract<
  NumberSnakeDifficultyAnalysis,
  { status: "analyzed" }
>;

function readPositiveInteger(name: string, fallback: number): number {
  const index = Bun.argv.indexOf(`--${name}`);
  const value = index >= 0 ? Number(Bun.argv[index + 1]) : fallback;
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`--${name} must be a positive integer`);
  }
  return value;
}

function describeOutcome(analysis: NumberSnakeDifficultyAnalysis): string {
  const assessment = assessNumberSnakeDifficulty(analysis);
  switch (assessment.status) {
    case "classified":
      return `level-${assessment.difficulty}`;
    case "out-of-range":
      return assessment.reason;
    default:
      return assessment.status;
  }
}

function listTaughtBoardKeys(): Set<string> {
  const boards: NumberSnakeBoard[] = [
    numberSnakeTutorial.goal().session.problem.board,
    createGoalFigure(0).board,
    ...Object.values(linkFigures).map(({ board }) => board),
    ...Object.values(fillFigures).map(({ board }) => board),
  ];
  return new Set(boards.map(createNumberSnakeSymmetryKey));
}

type Candidate = {
  candidateNumber: number;
  outcome: string;
  /** 分析できた候補だけに持つ。 */
  entry: NumberSnakeProblemPoolEntry | null;
  nodeCount: number;
  nodeLimitHitCount: number;
  milliseconds: number;
};

function createCandidate(
  difficulty: NumberSnakeDifficulty,
  candidateNumber: number,
): Candidate {
  const startedAt = performance.now();
  const { hidingConditionIndex, ...conditions } =
    getNumberSnakeCandidateConditions(difficulty, candidateNumber);
  const { problem, answerPath, nodeCount, nodeLimitHitCount } =
    generateNumberSnakeProblem({
      generatorVersion: NUMBER_SNAKE_GENERATOR_VERSION,
      seed: String(candidateNumber),
      conditions,
    });
  const analysis = analyzeNumberSnakeDifficulty(problem);
  return {
    candidateNumber,
    outcome: describeOutcome(analysis),
    entry:
      analysis.status === "analyzed"
        ? toNumberSnakePoolEntry(
            { candidateNumber, hidingConditionIndex },
            encodeNumberSnakePath(problem, answerPath),
            createNumberSnakeSolveWorkload(analysis),
          )
        : null,
    nodeCount,
    nodeLimitHitCount,
    milliseconds: performance.now() - startedAt,
  };
}

const workerCount = 4;
const candidatesPerBatch = 50;

/** 候補どうしは互いに影響しないので、番号の範囲ごとに別のプロセスで調べる。 */
async function createCandidatesInWorker(
  difficulty: NumberSnakeDifficulty,
  firstCandidateNumber: number,
): Promise<Candidate[]> {
  const worker = Bun.spawn(
    [
      process.execPath,
      Bun.fileURLToPath(import.meta.url),
      "--worker",
      difficulty,
      String(firstCandidateNumber),
    ],
    { stdout: "pipe", stderr: "inherit" },
  );
  const output = await new Response(worker.stdout).text();
  if ((await worker.exited) !== 0) {
    throw new Error(`Worker failed for level ${difficulty}`);
  }
  return JSON.parse(output) as Candidate[];
}

function runWorker(): void {
  const [difficulty, firstCandidateNumber] = Bun.argv.slice(
    Bun.argv.indexOf("--worker") + 1,
  );
  console.log(
    JSON.stringify(
      Array.from({ length: candidatesPerBatch }, (_, index) =>
        createCandidate(
          difficulty as NumberSnakeDifficulty,
          Number(firstCandidateNumber) + index,
        ),
      ),
    ),
  );
}

function createEntryLikeness([
  ,
  ,
  encodedPath,
]: NumberSnakeProblemPoolEntry): NumberSnakeLikeness {
  return createNumberSnakeLikeness(
    decodeNumberSnakeProblem(encodedPath).board,
    decodeNumberSnakeAnswerPath(encodedPath),
  );
}

type LevelGeneration = {
  entries: NumberSnakeProblemPoolEntry[];
  candidates: Candidate[];
  closeCandidateNumbers: number[];
};

async function generateLevel(
  difficulty: NumberSnakeDifficulty,
  perLevel: number,
): Promise<LevelGeneration> {
  const taughtBoardKeys = listTaughtBoardKeys();
  const entries: NumberSnakeProblemPoolEntry[] = [];
  const likenesses: NumberSnakeLikeness[] = [];
  const candidates: Candidate[] = [];
  const closeCandidateNumbers: number[] = [];

  function examine(candidate: Candidate): void {
    candidates.push(candidate);
    const { entry, outcome, candidateNumber } = candidate;
    if (
      entry === null ||
      outcome !== `level-${difficulty}` ||
      taughtBoardKeys.has(
        createNumberSnakeSymmetryKey(decodeNumberSnakeProblem(entry[2]).board),
      )
    ) {
      return;
    }
    const likeness = createEntryLikeness(entry);
    if (
      likenesses.some((other) => isCloseNumberSnakeProblem(likeness, other))
    ) {
      closeCandidateNumbers.push(candidateNumber);
      return;
    }
    entries.push(entry);
    likenesses.push(likeness);
  }

  while (entries.length < perLevel) {
    const firstCandidateNumber = candidates.length;
    const batches = await Promise.all(
      Array.from({ length: workerCount }, (_, index) =>
        createCandidatesInWorker(
          difficulty,
          firstCandidateNumber + index * candidatesPerBatch,
        ),
      ),
    );
    for (const candidate of batches.flat()) {
      if (entries.length < perLevel) {
        examine(candidate);
      }
    }
  }
  return { entries, candidates, closeCandidateNumbers };
}

function quantile(sortedValues: readonly number[], ratio: number): number {
  const position = (sortedValues.length - 1) * ratio;
  const lowerValue = sortedValues[Math.floor(position)] ?? Number.NaN;
  const upperValue = sortedValues[Math.ceil(position)] ?? Number.NaN;
  return lowerValue + (upperValue - lowerValue) * (position % 1);
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  const sorted = values.toSorted((left, right) => left - right);
  const [low, middle, high, minimum, maximum] = [0.1, 0.5, 0.9, 0, 1].map(
    (ratio) => formatNumber(quantile(sorted, ratio)),
  );
  return `${low}/${middle}/${high} (${minimum}〜${maximum})`;
}

function countBy<T>(values: readonly T[], keyOf: (value: T) => string): string {
  return [...Map.groupBy(values, keyOf)]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, group]) => `${key} ${group.length}`)
    .join("、");
}

function printTable(
  header: readonly string[],
  rows: readonly (readonly (string | number)[])[],
): void {
  console.log(`| ${header.join(" | ")} |`);
  console.log(`|${header.map(() => "---").join("|")}|`);
  for (const row of rows) {
    console.log(`| ${row.join(" | ")} |`);
  }
}

/** 1問を1行にして、差分を読みやすくする。 */
function formatPoolJson(pool: NumberSnakeProblemPool): string {
  const formattedLevels = levels
    .map(
      (difficulty) =>
        `    "${difficulty}": [\n${pool.levels[difficulty]
          .map((entry) => `      ${JSON.stringify(entry)}`)
          .join(",\n")}\n    ]`,
    )
    .join(",\n");
  return `{\n  "generatorVersion": ${JSON.stringify(pool.generatorVersion)},\n  "levels": {\n${formattedLevels}\n  }\n}\n`;
}

async function generatePool(): Promise<void> {
  const perLevel = readPositiveInteger("per-level", defaultPerLevel);
  const generations: (readonly [NumberSnakeDifficulty, LevelGeneration])[] = [];
  for (const difficulty of levels) {
    const generation = await generateLevel(difficulty, perLevel);
    generations.push([difficulty, generation]);
    console.log(
      `L${difficulty}: ${perLevel}問 / 候補 ${generation.candidates.length}`,
    );
  }
  writeFileSync(
    outputPath,
    formatPoolJson({
      generatorVersion: NUMBER_SNAKE_GENERATOR_VERSION,
      levels: Object.fromEntries(
        generations.map(([difficulty, { entries }]) => [difficulty, entries]),
      ) as unknown as NumberSnakeProblemPool["levels"],
    }),
  );

  console.log("\n## 収率");
  printTable(
    [
      "L",
      "候補",
      "候補/問",
      "内訳",
      "近い問題で除いた候補",
      "答えの確かめを打ち切った回数",
      "確かめの局面",
      "1候補 ms",
    ],
    generations.map(
      ([difficulty, { entries, candidates, closeCandidateNumbers }]) => [
        difficulty,
        candidates.length,
        formatNumber(candidates.length / entries.length),
        countBy(candidates, ({ outcome }) => outcome),
        closeCandidateNumbers.join("、") || "なし",
        candidates.reduce(
          (sum, { nodeLimitHitCount }) => sum + nodeLimitHitCount,
          0,
        ),
        candidates.reduce((sum, { nodeCount }) => sum + nodeCount, 0),
        describeDistribution(
          candidates.map(({ milliseconds }) => milliseconds),
        ),
      ],
    ),
  );
}

type VerifiedProblem = {
  difficulty: NumberSnakeDifficulty;
  entry: NumberSnakeProblemPoolEntry;
  identity: NumberSnakeProblemIdentity;
  problem: NumberSnakeProblem;
  answerPath: readonly number[];
  analysis: AnalyzedDifficulty;
  steps: readonly NumberSnakeReadingStep[];
};

/** 1問を、問題集の表記から読み直した盤面だけで確かめ直す。食い違いは `failures` に足す。 */
function verifyEntry(
  difficulty: NumberSnakeDifficulty,
  entry: NumberSnakeProblemPoolEntry,
  failures: string[],
): VerifiedProblem | null {
  const [candidateNumber, hidingConditionIndex, encodedPath] = entry;
  const label = `L${difficulty} ${candidateNumber}`;
  function check(passed: boolean, failure: string): void {
    if (!passed) {
      failures.push(`${label}: ${failure}`);
    }
  }

  const identity = toNumberSnakePoolIdentity(entry, difficulty);
  const { problem, workload } = toNumberSnakePooledProblem(entry, difficulty);
  const answerPath = decodeNumberSnakeAnswerPath(encodedPath);
  const { hidingConditionIndex: expectedConditionIndex, size } =
    getNumberSnakeCandidateConditions(difficulty, candidateNumber);
  check(
    expectedConditionIndex === hidingConditionIndex &&
      size === identity.conditions.size,
    "候補番号と生成条件が合わない",
  );

  const regenerated = generateNumberSnakeProblem(identity);
  check(
    encodeNumberSnakePath(regenerated.problem, regenerated.answerPath) ===
      encodedPath,
    "identity から同じ問題が作れない",
  );

  const { answerCount, completed } = countNumberSnakeAnswers(problem.board, {
    answerLimit: 2,
    nodeLimit: 1_000_000,
  });
  check(completed && answerCount === 1, "答えが1つに決まらない");

  const answer: number[] = Array(answerPath.length).fill(0);
  answerPath.forEach((cellIndex, order) => {
    answer[cellIndex] = order + 1;
  });
  check(
    isNumberSnakeSolved(problem.board.size, answer),
    "答えがプレイ中の判定を通らない",
  );
  const solve = traceNumberSnakeHumanSolve(problem.board);
  check(
    solve.status === "solved" && solve.numbers.join() === answer.join(),
    "読んで解いた盤面が答えと合わない",
  );

  const analysis = analyzeNumberSnakeDifficulty(problem);
  check(
    describeOutcome(analysis) === `level-${difficulty}`,
    `分析し直すと ${describeOutcome(analysis)}`,
  );
  if (analysis.status !== "analyzed") {
    return null;
  }
  check(
    JSON.stringify(createNumberSnakeSolveWorkload(analysis)) ===
      JSON.stringify(workload),
    "作業の量が分析し直した値と合わない",
  );
  return {
    difficulty,
    entry,
    identity,
    problem,
    answerPath,
    analysis,
    steps: solve.steps,
  };
}

/** 回転・裏返しと番号の反転で、読みの向きだけを変えた盤面。 */
function listTurnedBoards({
  size,
  givens,
}: NumberSnakeBoard): NumberSnakeBoard[] {
  const quarterTurned = givens.map(
    (_, cellIndex) =>
      givens[
        (size - 1 - (cellIndex % size)) * size + Math.floor(cellIndex / size)
      ] ?? null,
  );
  const mirrored = givens.map(
    (_, cellIndex) =>
      givens[
        Math.floor(cellIndex / size) * size + size - 1 - (cellIndex % size)
      ] ?? null,
  );
  const numbersReversed = givens.map((number) =>
    number === null ? null : givens.length + 1 - number,
  );
  return [quarterTurned, mirrored, numbersReversed].map((turned) => ({
    size,
    givens: turned,
  }));
}

function countCloseProblemPairs(problems: readonly VerifiedProblem[]): number {
  const likenesses = problems.map(({ problem, answerPath }) =>
    createNumberSnakeLikeness(problem.board, answerPath),
  );
  return likenesses.reduce(
    (sum, likeness, index) =>
      sum +
      likenesses
        .slice(index + 1)
        .filter((other) => isCloseNumberSnakeProblem(likeness, other)).length,
    0,
  );
}

function countDuplicates(keys: readonly string[]): number {
  return keys.length - new Set(keys).size;
}

function printFeatureDistributions(problems: readonly VerifiedProblem[]): void {
  console.log("\n## 特徴（10/50/90 パーセンタイルと、最小〜最大）");
  const features: readonly (readonly [
    string,
    (analysis: AnalyzedDifficulty) => number,
  ])[] = [
    ["置く数字", ({ scale }) => scale.hiddenNumberCount],
    [
      "見える割合",
      ({ scale }) => 1 - scale.hiddenNumberCount / (scale.size * scale.size),
    ],
    ["いちばん長い抜け", ({ scale }) => scale.longestHiddenRunLength],
    ["マスの読み", ({ reading }) => reading.cellReadingCount],
    [
      "すぐ行き詰まる仮置き",
      ({ reading }) => reading.immediateContradictionCount,
    ],
    [
      "仮に置く合計",
      ({ reading }) =>
        reading.immediateContradictionCount + reading.lookaheadCount,
    ],
    ["先をたどる仮置き", ({ reading }) => reading.lookaheadCount],
    [
      "先をたどる仮置き（見つけにくい読みまで使う）",
      ({ reading }) => reading.strongLookaheadCount,
    ],
    ["頭に置く最大", ({ reading }) => reading.maximumHeldNumberCount],
    ["頭に置く合計", ({ reading }) => reading.heldNumberCount],
    ["候補の多さ", ({ reading }) => reading.widestCandidateCount],
    ["入口", ({ reading }) => reading.entryRatio],
  ];
  const groups = [
    ...Map.groupBy(problems, ({ difficulty }) => difficulty),
    ...Map.groupBy(
      problems,
      ({ difficulty, problem }) =>
        `${difficulty}（${problem.board.size}×${problem.board.size}）`,
    ),
  ];
  printTable(
    ["L", "件数", ...features.map(([name]) => name)],
    groups.map(([label, group]) => [
      label,
      group.length,
      ...features.map(([, getValue]) =>
        describeDistribution(group.map(({ analysis }) => getValue(analysis))),
      ),
    ]),
  );
}

/** 各レベルで、要る読みがいちばん少ない問題（検査 C1）。 */
function printWeakestProblems(problems: readonly VerifiedProblem[]): void {
  const weakestCount = 3;
  console.log("\n## 要る読みがいちばん少ない問題");
  const weightKeys = [
    "lookaheadCount",
    "immediateContradictionCount",
    "maximumHeldNumberCount",
    "cellReadingCount",
  ] as const;
  printTable(
    ["L", "問題 ID", "盤面", "先", "すぐ", "頭", "マスの読み", "入口"],
    [...Map.groupBy(problems, ({ difficulty }) => difficulty)].flatMap(
      ([difficulty, group]) =>
        group
          .toSorted(
            (left, right) =>
              weightKeys
                .map(
                  (key) =>
                    left.analysis.reading[key] - right.analysis.reading[key],
                )
                .find((difference) => difference !== 0) ??
              right.analysis.reading.entryRatio -
                left.analysis.reading.entryRatio,
          )
          .slice(0, weakestCount)
          .map(({ identity, analysis: { scale, reading } }) => [
            difficulty,
            createProblemId(identity),
            `${scale.size}×${scale.size}`,
            ...weightKeys.map((key) => reading[key]),
            formatNumber(reading.entryRatio),
          ]),
    ),
  );
}

function printNaivePlays(
  problems: readonly VerifiedProblem[],
  problemsPerLevel: number,
): void {
  const attempts = 30;
  const wrongTrialLimit = 60;
  const acceptableWrongTrialCount = 3;
  console.log(
    `\n## 素朴な解き方（各レベルの先頭から ${problemsPerLevel}問 × ${attempts}回）`,
  );
  printTable(
    [
      "L",
      "1から順: 置く数以内の戻しで解けた",
      `試し置き: 外れ${acceptableWrongTrialCount}回以内かつ置く数以内の戻しで解けた`,
      "同左の、1問ごとの割合",
      "同左が半分以上の問題",
      `試し置き: 外れた試し（${wrongTrialLimit}で打ち切り）`,
    ],
    [...Map.groupBy(problems, ({ difficulty }) => difficulty)].map(
      ([difficulty, group]) => {
        const playsByProblem = group
          .slice(0, problemsPerLevel)
          .map((verified) =>
            Array.from({ length: attempts }, (_, attempt) => {
              const { board } = verified.problem;
              const { hiddenNumberCount } = verified.analysis.scale;
              const random = createProblemSeededRandom(
                `number-snake-naive:${difficulty}:${verified.entry[0]}:${attempt}`,
              );
              const inOrder = playNumberSnakeInOrder(
                board,
                random,
                hiddenNumberCount + 1,
              );
              const trial = playNumberSnakeByTrial(
                board,
                random,
                wrongTrialLimit,
              );
              return {
                solvedInOrder: inOrder.solved,
                pushedThrough:
                  trial.solved &&
                  trial.wrongTrialCount <= acceptableWrongTrialCount &&
                  trial.undoneNumberCount <= hiddenNumberCount,
                wrongTrialCount: Math.min(
                  trial.wrongTrialCount,
                  wrongTrialLimit,
                ),
              };
            }),
          );
        const plays = playsByProblem.flat();
        const pushedThroughRatios = playsByProblem.map(
          (problemPlays) =>
            problemPlays.filter(({ pushedThrough }) => pushedThrough).length /
            attempts,
        );
        return [
          difficulty,
          formatNumber(
            plays.filter(({ solvedInOrder }) => solvedInOrder).length /
              plays.length,
          ),
          formatNumber(
            plays.filter(({ pushedThrough }) => pushedThrough).length /
              plays.length,
          ),
          describeDistribution(pushedThroughRatios),
          pushedThroughRatios.filter((ratio) => ratio >= 0.5).length,
          describeDistribution(
            plays.map(({ wrongTrialCount }) => wrongTrialCount),
          ),
        ];
      },
    ),
  );
}

function verifyPool(): void {
  const startedAt = performance.now();
  const failures: string[] = [];
  const problems = levels.flatMap((difficulty) =>
    listNumberSnakePoolEntries(difficulty).flatMap(
      (entry) => verifyEntry(difficulty, entry, failures) ?? [],
    ),
  );

  for (const difficulty of levels) {
    const numbers = listNumberSnakePoolEntries(difficulty).map(
      ([candidateNumber]) => candidateNumber,
    );
    if (numbers.some((number, index) => number <= (numbers[index - 1] ?? -1))) {
      failures.push(`L${difficulty}: 候補番号の順に並んでいない`);
    }
  }

  console.log("## 重複と近い問題（全問の組から数え直した件数）");
  const symmetryKeys = problems.map(({ problem }) =>
    createNumberSnakeSymmetryKey(problem.board),
  );
  const taughtBoardKeys = listTaughtBoardKeys();
  const duplicateCount = countDuplicates(symmetryKeys);
  const taughtCount = symmetryKeys.filter((key) =>
    taughtBoardKeys.has(key),
  ).length;
  if (duplicateCount > 0 || taughtCount > 0) {
    failures.push("同じ問題か、チュートリアル・遊び方の盤面と同じ問題がある");
  }
  console.log(
    `向きと番号の並びをそろえて同じ問題 ${duplicateCount}、チュートリアル・遊び方の盤面と同じ問題 ${taughtCount}`,
  );

  const rows = [...Map.groupBy(problems, ({ difficulty }) => difficulty)].map(
    ([difficulty, group]) => {
      const closePairCount = countCloseProblemPairs(group);
      if (closePairCount > 0) {
        failures.push(`L${difficulty}: 近い問題の組 ${closePairCount}`);
      }
      const turnedCount = group.filter(({ problem }) =>
        listTurnedBoards(problem.board).some(
          (board) =>
            describeOutcome(analyzeNumberSnakeDifficulty({ board })) !==
            `level-${difficulty}`,
        ),
      ).length;
      return [
        difficulty,
        group.length,
        closePairCount,
        turnedCount,
        countDuplicates(group.map(({ steps }) => JSON.stringify(steps))),
        describeDistribution(
          group.flatMap(({ steps }) =>
            steps.map(({ decidedCount }) => decidedCount),
          ),
        ),
        countBy(
          group,
          ({ identity }) =>
            `${identity.conditions.keepRatio}/${identity.conditions.hiddenRunLimit ?? "-"}`,
        ),
      ];
    },
  );
  printTable(
    [
      "L",
      "件数",
      "近い組",
      "向きか番号の並びを変えるとレベルが変わる",
      "解く手順の指紋の重複",
      "1段で決まる数",
      "生成条件（残す割合/続けて隠す上限）",
    ],
    rows,
  );
  printFeatureDistributions(problems);
  printWeakestProblems(problems);

  if (Bun.argv.includes("--naive")) {
    printNaivePlays(problems, readPositiveInteger("naive", defaultPerLevel));
  }

  const json = readFileSync(outputPath);
  const selectionTimes = levels.flatMap((difficulty) =>
    Array.from({ length: 200 }, (_, attempt) => {
      const selectedAt = performance.now();
      selectNumberSnakeProblemForDifficulty(difficulty, `verify-${attempt}`);
      return performance.now() - selectedAt;
    }),
  );
  console.log(
    `\n問題集 ${json.byteLength} バイト、gzip ${gzipSync(json, { level: 9 }).byteLength} バイト。選んで復元する時間 ${describeDistribution(selectionTimes)} ms`,
  );
  console.log(
    `確かめた時間 ${((performance.now() - startedAt) / 1000).toFixed(1)} 秒`,
  );
  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
  console.log(`--verify: ${problems.length}問、不一致 0 件`);
}

if (Bun.argv.includes("--help")) {
  console.log(usage);
} else if (Bun.argv.includes("--worker")) {
  runWorker();
} else if (Bun.argv.includes("--verify")) {
  verifyPool();
} else {
  await generatePool();
}
