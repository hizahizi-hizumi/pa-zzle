import { mkdirSync, writeFileSync } from "node:fs";
import { createProblemId } from "@pa-zzle/shared/problem-id";
import { type DifficultyLevel, difficultyLevels } from "@/games/difficulty";
import {
  assessTangramDifficulty,
  type TangramAssessedFeatures,
  type TangramDifficultyAssessment,
} from "@/games/tangram/difficulty";
import { analyzeTangramDifficulty } from "@/games/tangram/problem/difficulty-analysis";
import { listExactTangramSolutions } from "@/games/tangram/problem/generation/exact-solver";
import {
  measureOutlineSize,
  readOutline,
} from "@/games/tangram/problem/generation/outline";
import {
  generateTangramCandidate,
  TANGRAM_CANDIDATE_MAX_SIZE,
  type TangramCandidateConditions,
} from "@/games/tangram/problem/generator";
import {
  canFillWithoutTurning,
  drawTangramInitialOrientations,
} from "@/games/tangram/problem/initial-orientations";
import {
  createTangramProblem,
  TANGRAM_GENERATOR_VERSION,
} from "@/games/tangram/problem/problem";
import {
  listTangramPoolEntries,
  type TangramProblemPool,
  type TangramProblemPoolEntry,
  toTangramPoolIdentity,
} from "@/games/tangram/problem/problem-pool";
import {
  formatTangramOutline,
  parseTangramOutline,
} from "@/games/tangram/puzzle/notation";
import { isTangramSolved } from "@/games/tangram/puzzle/rules";
import { tangramTutorialBoard } from "@/games/tangram/tutorial/tutorial";
import { countOccurrences } from "../toolkit/counts";
import {
  appendJsonLines,
  resumeJsonLines,
  takeContiguous,
} from "../toolkit/jsonl";
import { readToolOptions } from "../toolkit/options";
import { formatPoolJson } from "../toolkit/pool-json";
import { lowerQuantile } from "../toolkit/statistics";
import { defineWorkers, drainQueue, isWorkerProcess } from "../toolkit/workers";
import { tangramLeadingSeeds } from "./leading-seeds";
import {
  describeSilhouette,
  looksAlike,
  measureLikeness,
  type SilhouetteLook,
} from "./silhouette-likeness";

const defaultPerLevel = 10;
const defaultLikenessPercent = 70;
const defaultSameCornersPercent = 30;
/** 違うレベルの影どうしは、続けて解かないので、ゆるく比べる。 */
const LOWEST_LIKENESS_ACROSS_LEVELS = 0.85;

const usage = `Usage: bun run --cwd problem-pools generate tangram [options]

レベルごとに、調査で選んだ影（leading-seeds.ts）を先頭に並べ、残りは、続ける影の作り方（supplyRecipes）を1つずつ巡回して候補を作り、
分析・分類して、候補番号の順に採る。回すか裏返すと似て見える影と、1枚を除いた6枚の形が同じ影は飛ばす。

Options:
  --per-level <n>    レベルごとの問題数 (default: ${defaultPerLevel})
  --likeness <p>     同じレベルの影と、重なりがこの百分率以上なら似ているとみなす (default: ${defaultLikenessPercent})。
                     500問にするなら 90 を使う。--verify にも同じ値を渡す
  --same-corners <p> 角の数が同じ影を、レベルのこの百分率までにする (default: ${defaultSameCornersPercent})。500問にするなら 50 を使う。
                     --verify にも同じ値を渡す
  --jobs <n>         並列ワーカー数 (default: 4)
  --block <n>        1つのワーカーに渡す候補数 (default: 50)
  --cache-dir <d>    調べた候補を作り方ごとに <d> へ追記し、あれば読んで続きから作る
  --deadline <s>     この秒数を過ぎたら新しい候補を流さず、調べた分を残して終える（終わっていなければ終了コード 3）
  --measure <s>      問題集を書かずに、この秒数だけ候補を調べ、レベルごとの1秒あたりの採れる数を出す（検査 E1）
  --verify           生成せず、同梱の問題集の全問を確かめ直す。埋め方は生成と別の手順で数え、プレイの判定に通し、分類・始めの
                     向き・置き違える枚数の見込み・似た影・チュートリアルの影との重なりを確かめ、分布を出す`;

const options = readToolOptions(usage, {
  values: [
    "per-level",
    "likeness",
    "same-corners",
    "jobs",
    "block",
    "cache-dir",
    "deadline",
    "measure",
  ],
  flags: ["verify"],
});

const outputPath = new URL(
  "../../frontend/src/games/tangram/problem/problem-pool.json",
  import.meta.url,
);

/** 先頭の影（leading-seeds.ts）を作った作り方。まとまった影になるほど別々の影が先に尽きるので、ほかの影には使わない。 */
const leadingRecipes: readonly TangramCandidateConditions[] = [
  false,
  true,
].flatMap((mixesSideFamilies) =>
  [4, 12, 30].map((attachmentChoiceCount) => ({
    mixesSideFamilies,
    attachmentChoiceCount,
  })),
);
/** 先頭の影に続ける影の作り方。付け方を見比べずにつなぐので、別々の影が多く採れる。 */
const supplyRecipes: readonly TangramCandidateConditions[] = [true, false].map(
  (mixesSideFamilies) => ({ mixesSideFamilies, attachmentChoiceCount: 1 }),
);
/** seed は `<列>-<作り方の番号>-<候補番号>`。作り方の番号は並びの位置なので、足すときは後ろに足す。 */
const recipes = [...leadingRecipes, ...supplyRecipes];
const supplyRecipeIndexes = supplyRecipes.map(
  (_, index) => leadingRecipes.length + index,
);
const seedSeries = "tangram";

function getSeed(recipeIndex: number, index: number): string {
  return `${seedSeries}-${recipeIndex}-${index}`;
}

function getRecipe(seed: string): TangramCandidateConditions {
  return recipes[Number(seed.split("-")[1])]!;
}

/** 先頭の影に続ける影の作り方。レベル5は、向きの組が混ざる影だけ。 */
function listLevelRecipes(level: DifficultyLevel): number[] {
  return supplyRecipeIndexes.filter(
    (recipeIndex) => level !== "5" || recipes[recipeIndex]!.mixesSideFamilies,
  );
}

/** 調べた候補。`index` は作り方の中の番号。`outline` と `level` は、レベルに分類された候補だけに持つ。 */
type Candidate = {
  index: number;
  cpuMilliseconds: number;
  outcome: string;
  outline?: string;
  level?: DifficultyLevel;
};

function describeAssessment(assessment: TangramDifficultyAssessment): string {
  switch (assessment.status) {
    case "classified":
      return `L${assessment.difficulty}`;
    case "out-of-range":
      return assessment.reason;
    default:
      return assessment.status;
  }
}

type Batch = { recipeIndex: number; start: number; count: number };

/** ほかの処理と CPU を取り合っても変わりにくいよう、この子プロセスが使った CPU の時間で測る。 */
function getCpuMilliseconds(since: NodeJS.CpuUsage): number {
  const { user, system } = process.cpuUsage(since);
  return (user + system) / 1000;
}

function evaluateCandidate(recipeIndex: number, index: number): Candidate {
  const startedAt = process.cpuUsage();
  const polygon = generateTangramCandidate(
    getSeed(recipeIndex, index),
    recipes[recipeIndex]!,
  );
  const assessment =
    polygon === null
      ? null
      : assessTangramDifficulty(analyzeTangramDifficulty(polygon));
  return {
    index,
    cpuMilliseconds: getCpuMilliseconds(startedAt),
    outcome: assessment === null ? "unusable" : describeAssessment(assessment),
    ...(polygon !== null &&
      assessment?.status === "classified" && {
        outline: formatTangramOutline(polygon),
        level: assessment.difficulty,
      }),
  };
}

function evaluateBatch({ recipeIndex, start, count }: Batch): Candidate[] {
  return Array.from({ length: count }, (_, offset) =>
    evaluateCandidate(recipeIndex, start + offset),
  );
}

/** `deadlineMs` まで、作り方を1つずつ巡回して候補を調べる。 */
function measureYield({
  worker,
  workerCount,
  seconds,
}: {
  worker: number;
  workerCount: number;
  seconds: number;
}): (Candidate & { recipeIndex: number })[] {
  const startedAt = performance.now();
  const candidates: (Candidate & { recipeIndex: number })[] = [];
  for (
    let number = worker;
    performance.now() - startedAt < seconds * 1000;
    number += workerCount
  ) {
    const recipeIndex =
      supplyRecipeIndexes[number % supplyRecipeIndexes.length]!;
    candidates.push({
      recipeIndex,
      ...evaluateCandidate(
        recipeIndex,
        Math.floor(number / supplyRecipeIndexes.length),
      ),
    });
  }
  return candidates;
}

function getMisplacementCount({ mistakeCount }: TangramAssessedFeatures) {
  return Math.round(mistakeCount);
}

function createPoolEntry(outline: string): TangramProblemPoolEntry {
  const polygon = parseTangramOutline(outline);
  const assessment = assessTangramDifficulty(analyzeTangramDifficulty(polygon));
  if (assessment.status !== "classified") {
    throw new Error(`${outline}: ${describeAssessment(assessment)}`);
  }
  return [
    outline,
    drawTangramInitialOrientations(polygon),
    getMisplacementCount(assessment.features),
  ];
}

type PoolProblem = {
  entry: TangramProblemPoolEntry;
  level: DifficultyLevel;
};

/** 問題集の1問を、生成の途中の値を使わずに確かめ直す。 */
function verifyProblem({ entry, level }: PoolProblem): {
  failures: string[];
  solutionCount: number;
  features: TangramAssessedFeatures | null;
} {
  const [outline, initialOrientations, expectedMisplacementCount] = entry;
  const problem = createTangramProblem(toTangramPoolIdentity(entry));
  const solutions = listExactTangramSolutions(problem);
  const assessment = assessTangramDifficulty(
    analyzeTangramDifficulty(problem.outline),
  );
  const features =
    assessment.status === "classified" ? assessment.features : null;
  const { width, height } = measureOutlineSize(readOutline(problem.outline));
  const checks = [
    ["埋め方が無い", solutions.length > 0],
    [
      "埋め方がプレイの判定でクリアにならない",
      solutions.every((solution) => isTangramSolved(problem, solution)),
    ],
    [
      `埋め方の数が分析と違う（${solutions.length} と ${features?.solutionCount}）`,
      solutions.length === features?.solutionCount,
    ],
    [
      "始めの向きのままで埋まる",
      !canFillWithoutTurning(problem.initialOrientations, solutions),
    ],
    [
      "始めの向きが引き直した値と違う",
      drawTangramInitialOrientations(problem.outline) === initialOrientations,
    ],
    [
      "置き違える枚数の見込みが測り直した値と違う",
      features !== null &&
        getMisplacementCount(features) === expectedMisplacementCount,
    ],
    [
      `分類し直すと ${describeAssessment(assessment)}`,
      assessment.status === "classified" && assessment.difficulty === level,
    ],
    [
      "影が大きさの上限を超える",
      width <= TANGRAM_CANDIDATE_MAX_SIZE.width &&
        height <= TANGRAM_CANDIDATE_MAX_SIZE.height,
    ],
  ] as const;
  return {
    failures: checks.flatMap(([message, passes]) =>
      passes ? [] : [`L${level} ${outline}: ${message}`],
    ),
    solutionCount: solutions.length,
    features,
  };
}

const workers = defineWorkers(import.meta.url, {
  evaluateBatch,
  measureYield,
  createPoolEntry,
  verifyProblem,
});

type ChosenSilhouette = { outline: string; look: SilhouetteLook };

function getLikenessLimit(): number {
  return options.readPositiveInteger("likeness", defaultLikenessPercent) / 100;
}

/** 角の数が同じ影を、1つのレベルに何問まで入れるか。 */
function getSameCornerCountLimit(perLevel: number): number {
  return Math.ceil(
    (perLevel *
      options.readPositiveInteger("same-corners", defaultSameCornersPercent)) /
      100,
  );
}

/** すでに選んだ影と並べてよいか。 */
function isDistinct(
  look: SilhouetteLook,
  sameLevel: readonly ChosenSilhouette[],
  otherLevels: readonly ChosenSilhouette[],
  likenessLimit: number,
): boolean {
  return (
    !sameLevel.some((other) => looksAlike(look, other.look, likenessLimit)) &&
    !otherLevels.some((other) =>
      looksAlike(
        look,
        other.look,
        Math.max(likenessLimit, LOWEST_LIKENESS_ACROSS_LEVELS),
      ),
    )
  );
}

function regenerateLeadingSilhouette(seed: string): string {
  const polygon = generateTangramCandidate(seed, getRecipe(seed));
  if (polygon === null) {
    throw new Error(`${seed}: 影を作れない`);
  }
  return formatTangramOutline(polygon);
}

const looksByOutline = new Map<string, SilhouetteLook>();

function getLook(outline: string): SilhouetteLook {
  let look = looksByOutline.get(outline);
  if (look === undefined) {
    look = describeSilhouette(parseTangramOutline(outline));
    looksByOutline.set(outline, look);
  }
  return look;
}

const tutorialSilhouette: ChosenSilhouette = {
  outline: formatTangramOutline(tangramTutorialBoard.outline),
  look: describeSilhouette(tangramTutorialBoard.outline),
};

type Selection = Record<DifficultyLevel, ChosenSilhouette[]>;

/** 先頭の影に続けて、候補番号の順に採る。作り方のどれかがまだ調べていない番号より先は見ない。 */
function selectSilhouettes(
  candidatesByRecipe: readonly (readonly Candidate[])[],
  perLevel: number,
): Selection {
  const likenessLimit = getLikenessLimit();
  const sameCornerCountLimit = getSameCornerCountLimit(perLevel);
  const selection = Object.fromEntries(
    difficultyLevels.map(({ id }) => [
      id,
      tangramLeadingSeeds[id]
        .slice(0, perLevel)
        .map(regenerateLeadingSilhouette)
        .map((outline) => ({ outline, look: getLook(outline) })),
    ]),
  ) as Selection;
  for (const { id: level } of difficultyLevels) {
    const chosen = selection[level];
    const otherLevels = [
      tutorialSilhouette,
      ...difficultyLevels.flatMap(({ id }) =>
        id === level ? [] : selection[id],
      ),
    ];
    const levelRecipes = listLevelRecipes(level);
    const checkedCount = Math.min(
      ...levelRecipes.map(
        (recipeIndex) => candidatesByRecipe[recipeIndex]!.length,
      ),
    );
    for (let index = 0; index < checkedCount; index += 1) {
      for (const recipeIndex of levelRecipes) {
        const candidate = candidatesByRecipe[recipeIndex]![index]!;
        if (
          chosen.length >= perLevel ||
          candidate.level !== level ||
          candidate.outline === undefined
        ) {
          continue;
        }
        const look = getLook(candidate.outline);
        const sameCornerCount = chosen.filter(
          (other) => other.look.cornerCount === look.cornerCount,
        ).length;
        if (
          sameCornerCount < sameCornerCountLimit &&
          isDistinct(look, chosen, otherLevels, likenessLimit)
        ) {
          chosen.push({ outline: candidate.outline, look });
        }
      }
    }
  }
  return selection;
}

/** 足りないレベルが使う作り方を、同じ番号まで進める。 */
function planBatches(
  candidatesByRecipe: readonly (readonly Candidate[])[],
  unfinishedLevels: readonly DifficultyLevel[],
  block: number,
  jobs: number,
): Batch[] {
  const recipeIndexes = [
    ...new Set(unfinishedLevels.flatMap(listLevelRecipes)),
  ];
  const checkedCount = Math.min(
    ...recipeIndexes.map(
      (recipeIndex) => candidatesByRecipe[recipeIndex]!.length,
    ),
  );
  const target =
    checkedCount + block * Math.ceil((jobs * 4) / recipeIndexes.length);
  return Array.from(
    { length: Math.ceil((target - checkedCount) / block) },
    (_, round) => checkedCount + round * block,
  ).flatMap((start) =>
    recipeIndexes.flatMap((recipeIndex) =>
      candidatesByRecipe[recipeIndex]!.length >= start + block
        ? []
        : [{ recipeIndex, start, count: block }],
    ),
  );
}

function getCachePath(cacheDirectory: string, recipeIndex: number): string {
  return `${cacheDirectory}/recipe-${recipeIndex}.jsonl`;
}

function readDeadline(startedAt: number): number {
  const seconds = options.read("deadline");
  return seconds === undefined
    ? Number.POSITIVE_INFINITY
    : startedAt + Number(seconds) * 1000;
}

/** 選び直しは、影どうしを比べるので重い。足りない数だけ見つかるまで待つために数える。 */
function countClassified(
  candidatesByRecipe: readonly (readonly Candidate[])[],
): Record<DifficultyLevel, number> {
  const counts = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
  for (const { level } of candidatesByRecipe.flat()) {
    if (level !== undefined) {
      counts[level] += 1;
    }
  }
  return counts;
}

function describeProgress(selection: Selection, perLevel: number): string {
  return difficultyLevels
    .map(({ id }) => `L${id} ${selection[id].length}/${perLevel}`)
    .join("、");
}

async function generatePool(): Promise<void> {
  const perLevel = options.readPositiveInteger("per-level", defaultPerLevel);
  const jobs = options.readPositiveInteger("jobs", 4);
  const block = options.readPositiveInteger("block", 50);
  const startedAt = performance.now();
  const deadline = readDeadline(startedAt);
  const cacheDirectory = options.read("cache-dir");
  if (cacheDirectory !== undefined) {
    mkdirSync(cacheDirectory, { recursive: true });
  }
  const candidatesByRecipe = recipes.map((_, recipeIndex) =>
    cacheDirectory === undefined
      ? []
      : takeContiguous(
          resumeJsonLines<Candidate>(getCachePath(cacheDirectory, recipeIndex)),
          ({ index }) => index,
        ),
  );

  let selection = selectSilhouettes(candidatesByRecipe, perLevel);
  let classifiedCounts = countClassified(candidatesByRecipe);
  while (true) {
    const unfinishedLevels = difficultyLevels
      .map(({ id }) => id)
      .filter((id) => selection[id].length < perLevel);
    if (unfinishedLevels.length === 0) {
      break;
    }
    if (performance.now() > deadline) {
      console.log(
        `期限を過ぎたので止める: ${describeProgress(selection, perLevel)}`,
      );
      process.exit(3);
    }
    await drainQueue(
      planBatches(candidatesByRecipe, unfinishedLevels, block, jobs),
      jobs,
      async (batch) => {
        const candidates = await workers.run("evaluateBatch", batch);
        candidatesByRecipe[batch.recipeIndex]!.push(...candidates);
        if (cacheDirectory !== undefined) {
          appendJsonLines(
            getCachePath(cacheDirectory, batch.recipeIndex),
            candidates,
          );
        }
      },
      deadline,
    );
    candidatesByRecipe.forEach((candidates, recipeIndex) => {
      candidatesByRecipe[recipeIndex] = takeContiguous(
        candidates,
        ({ index }) => index,
      );
    });
    const nextCounts = countClassified(candidatesByRecipe);
    const isWorthSelecting = unfinishedLevels.some(
      (id) =>
        nextCounts[id] - classifiedCounts[id] >=
        perLevel - selection[id].length,
    );
    const elapsed = `${((performance.now() - startedAt) / 1000).toFixed(0)}秒`;
    if (!isWorthSelecting) {
      console.log(
        `${elapsed}: 見つけた影 ${difficultyLevels.map(({ id }) => `L${id} ${nextCounts[id]}`).join("、")}`,
      );
      continue;
    }
    selection = selectSilhouettes(candidatesByRecipe, perLevel);
    classifiedCounts = nextCounts;
    console.log(`${elapsed}: ${describeProgress(selection, perLevel)}`);
  }

  const entries = await workers.runInProcesses(
    "createPoolEntry",
    difficultyLevels.flatMap(({ id }) =>
      selection[id].map(({ outline }) => outline),
    ),
    jobs,
  );
  const levels = Object.fromEntries(
    difficultyLevels.map(({ id }, index) => [
      id,
      entries.slice(index * perLevel, (index + 1) * perLevel),
    ]),
  ) as unknown as TangramProblemPool["levels"];
  writeFileSync(
    outputPath,
    formatPoolJson({ generatorVersion: TANGRAM_GENERATOR_VERSION }, levels),
  );
  console.log(`${perLevel}問ずつ書き出した`);
}

async function printYield(seconds: number): Promise<void> {
  const workerCount = options.readPositiveInteger("jobs", 4);
  const candidates = (
    await workers.runInProcesses(
      "measureYield",
      Array.from({ length: workerCount }, (_, worker) => ({
        worker,
        workerCount,
        seconds,
      })),
      workerCount,
    )
  ).flat();
  console.log(
    `候補 ${candidates.length}、影 ${candidates.filter(({ outcome }) => outcome !== "unusable").length}、並列 ${workerCount}、${seconds}秒`,
  );
  console.log(
    "\n| L | 採れた数 | 作り方ごと | CPU 1秒あたり | 500影の CPU 時間 |",
  );
  console.log("|---|---|---|---|---|");
  for (const { id } of difficultyLevels) {
    const levelRecipes = listLevelRecipes(id);
    const found = candidates.filter(({ level }) => level === id);
    const cpuSeconds =
      candidates
        .filter(({ recipeIndex }) => levelRecipes.includes(recipeIndex))
        .reduce((sum, { cpuMilliseconds }) => sum + cpuMilliseconds, 0) / 1000;
    const rate = found.length / cpuSeconds;
    console.log(
      `| ${[
        id,
        found.length,
        countOccurrences(found.map(({ recipeIndex }) => recipeIndex))
          .map(([recipeIndex, count]) => `${recipeIndex}: ${count}`)
          .join("、"),
        rate.toFixed(4),
        `${(500 / rate / 3600).toFixed(1)}時間`,
      ].join(" | ")} |`,
    );
  }
  console.log(
    `\n内訳: ${countOccurrences(candidates.map(({ outcome }) => outcome))
      .map(([outcome, count]) => `${outcome} ${count}`)
      .join("、")}`,
  );
}

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  const sorted = values.toSorted((first, second) => first - second);
  const [low, middle, high, minimum, maximum] = [0.1, 0.5, 0.9, 0, 1].map(
    (ratio) => Number(lowerQuantile(sorted, ratio).toFixed(1)),
  );
  return `${low}/${middle}/${high}（${minimum}〜${maximum}）`;
}

function listLikenessFailures(
  looks: ReadonlyMap<DifficultyLevel, readonly ChosenSilhouette[]>,
): string[] {
  const likenessLimit = getLikenessLimit();
  const failures: string[] = [];
  const silhouettes = [...looks].flatMap(([level, chosen]) =>
    chosen.map((silhouette) => ({ level, ...silhouette })),
  );
  let closest = 0;
  silhouettes.forEach((silhouette, index) => {
    const { level, outline, look } = silhouette;
    if (
      look.shapeKey === tutorialSilhouette.look.shapeKey ||
      looksAlike(look, tutorialSilhouette.look, LOWEST_LIKENESS_ACROSS_LEVELS)
    ) {
      failures.push(`L${level} ${outline}: チュートリアルの影に似ている`);
    }
    for (const other of silhouettes.slice(index + 1)) {
      const limit =
        level === other.level
          ? likenessLimit
          : Math.max(likenessLimit, LOWEST_LIKENESS_ACROSS_LEVELS);
      if (
        look.shapeKey === other.look.shapeKey ||
        looksAlike(look, other.look, limit)
      ) {
        failures.push(
          `L${level} ${outline} と L${other.level} ${other.outline}: 似ている`,
        );
      }
      if (level === other.level) {
        closest = Math.max(closest, measureLikeness(look, other.look));
      }
    }
  });
  console.log(`同じレベルで最も似た組の重なり: ${closest.toFixed(2)}`);
  return failures;
}

async function verifyPool(): Promise<void> {
  const problems: PoolProblem[] = difficultyLevels.flatMap(({ id }) =>
    listTangramPoolEntries(id).map((entry) => ({ entry, level: id })),
  );
  const results = await workers.runInProcesses(
    "verifyProblem",
    problems,
    options.readPositiveInteger("jobs", 4),
  );
  const failures = results.flatMap((result) => result.failures);
  const problemIds = problems.map(({ entry }) =>
    createProblemId(toTangramPoolIdentity(entry)),
  );
  if (new Set(problemIds).size < problemIds.length) {
    failures.push("問題 ID が重なる");
  }
  failures.push(
    ...listLikenessFailures(
      Map.groupBy(
        problems.map(({ entry: [outline], level }) => ({
          level,
          outline,
          look: getLook(outline),
        })),
        ({ level }) => level,
      ),
    ),
  );

  console.log(
    "\n| L | 問題 | 角だけの読みの重さ | 長さも見る読みの重さ | 手当たりの誤り | 角 | 埋め方 | 角の数ごと |",
  );
  console.log("|---|---|---|---|---|---|---|---|");
  for (const { id } of difficultyLevels) {
    const features = results.flatMap((result, index) =>
      problems[index]!.level === id && result.features !== null
        ? [result.features]
        : [],
    );
    const cornerCounts = countOccurrences(
      features.map(({ cornerCount }) => cornerCount),
      { numeric: true },
    );
    for (const [cornerCount, count] of cornerCounts) {
      if (count > getSameCornerCountLimit(features.length)) {
        failures.push(`L${id}: 角が${cornerCount}個の影が${count}問ある`);
      }
    }
    const cornerWeights = features.flatMap(({ cornerReadingWeight }) =>
      cornerReadingWeight === null ? [] : [cornerReadingWeight],
    );
    console.log(
      `| ${[
        id,
        features.length,
        cornerWeights.length === 0
          ? "止まる"
          : describeDistribution(cornerWeights),
        describeDistribution(
          features.map(({ sideReadingWeight }) => sideReadingWeight),
        ),
        describeDistribution(features.map(({ mistakeCount }) => mistakeCount)),
        describeDistribution(features.map(({ cornerCount }) => cornerCount)),
        describeDistribution(
          features.map(({ solutionCount }) => solutionCount),
        ),
        cornerCounts
          .map(([cornerCount, count]) => `${cornerCount}: ${count}`)
          .join("、"),
      ].join(" | ")} |`,
    );
  }

  if (failures.length > 0) {
    console.error(`\n--verify: 不一致 ${failures.length} 件`);
    console.error(failures.join("\n"));
    process.exit(1);
  }
  console.log(`\n--verify: ${problems.length}問、不一致 0 件`);
}

if (isWorkerProcess()) {
  await workers.serve();
} else if (options.has("verify")) {
  await verifyPool();
} else if (options.has("measure")) {
  await printYield(options.readPositiveInteger("measure", 60));
} else {
  await generatePool();
}
