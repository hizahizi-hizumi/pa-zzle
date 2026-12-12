import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { difficultyLevels } from "@/games/difficulty";
import {
  assessNurikabeDifficulty,
  type NurikabeDifficulty,
  nurikabeLevelCombinations,
} from "@/games/nurikabe/difficulty";
import {
  analyzeNurikabeDifficulty,
  measureNurikabeScale,
} from "@/games/nurikabe/problem/difficulty-analysis";
import {
  NURIKABE_LONG_TRIAL_ROUNDS,
  type NurikabeReadingFeatures,
  nurikabeReadingTiers,
} from "@/games/nurikabe/problem/generation/human-solver";
import { countNurikabeSolutions } from "@/games/nurikabe/problem/generation/solver";
import {
  countNurikabeClueDifference,
  createNurikabeNearProblemIndex,
  getNurikabeSymmetryKey,
  listNurikabeSymmetricClues,
  NURIKABE_NEAR_CLUE_DIFFERENCE,
} from "@/games/nurikabe/problem/generation/symmetry";
import { playNurikabeByTrial } from "@/games/nurikabe/problem/generation/trial-solver";
import {
  generateNurikabeCandidate,
  nurikabeCandidateConditions,
} from "@/games/nurikabe/problem/generator";
import {
  NURIKABE_GENERATOR_VERSION,
  type NurikabeProblem,
} from "@/games/nurikabe/problem/problem";
import {
  encodeNurikabePoolEntry,
  listNurikabePoolEntries,
  type NurikabeProblemPoolEntry,
  toNurikabePooledProblem,
} from "@/games/nurikabe/problem/problem-pool";
import { selectNurikabeProblemForDifficulty } from "@/games/nurikabe/problem-selection";
import { createProblemSeededRandom } from "@/games/problem-seed";

const defaultPerLevel = 500;
const defaultJobs = 4;
/** 1つのワーカーに渡す候補の数。重い 12×12 でも数十秒で返り、ワーカーの手が空かない大きさ。 */
const workerChunkSize = 6;
/** 素朴な解き方を1問に当てる回数。 */
const naiveRunCount = 5;
const defaultNaivePerLevel = 500;

const usage = `Usage: bun run generate:nurikabe-pool -- [options]

候補番号の順に、生成条件（盤 6・7・8・9・10・12 × 島の大きさの上限 × 伸ばす確率の36通り）を巡回して候補を作り、
分類されたレベルへ採る。盤の大きさが入りうるレベルがすべて埋まった条件は飛ばし、全レベルが埋まったら止める。
回転・反転で重なる問題は、レベルをまたいで先に採った方だけを残す。
候補ごとの結果を JSONL に貯めるので、止めても同じコマンドで続きから流せる。

Options:
  --per-level <n>    各レベルの問題数 (default: ${defaultPerLevel})
  --jobs <n>         並列ワーカー数 (default: ${defaultJobs})
  --cache <path>     候補ごとの結果の JSONL (default: <tmpdir>/nurikabe-problem-pool/candidates.jsonl)
  --verify           生成せず、同梱の問題集の全問を答えなしで読むモデルに解かせ直し、答えの数を数え直し、
                     分類がレベルと同じか・長い仮置きがどれも矛盾まで4段以内か・項目の読みの量が解き直した値と同じか・回転反転と近い問題の重複・
                     各レベルの件数を確かめ、分布を出す
  --naive <n>        --verify で、各レベルの先頭 n 問に素朴な解き方を ${naiveRunCount} 回ずつ当てる (default: ${defaultNaivePerLevel})`;

const outputPath = new URL(
  "../src/games/nurikabe/problem/problem-pool.json",
  import.meta.url,
);

function readOption(name: string): string | undefined {
  const index = Bun.argv.indexOf(`--${name}`);
  return index >= 0 ? Bun.argv[index + 1] : undefined;
}

function readPositiveInteger(name: string, fallback: number): number {
  const value = readOption(name);
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new RangeError(`--${name} must be a non-negative integer: ${value}`);
  }
  return parsed;
}

type CandidateRecord = {
  index: number;
  size: number;
  islandSizeLimit: number;
  growProbability: number;
  milliseconds: number;
  outcome: string;
  difficulty: NurikabeDifficulty | null;
  entry: NurikabeProblemPoolEntry | null;
  symmetryKey: string | null;
  repairCount: number | null;
  polishTryCount: number | null;
  polishKeptCount: number | null;
};

function getCandidateConditions(index: number) {
  return nurikabeCandidateConditions[
    index % nurikabeCandidateConditions.length
  ]!;
}

function evaluateCandidate(index: number): CandidateRecord {
  const conditions = getCandidateConditions(index);
  const startedAt = performance.now();
  const candidate = generateNurikabeCandidate(
    conditions,
    createProblemSeededRandom(`nurikabe-candidate-${index}`),
  );
  const milliseconds = Math.round(performance.now() - startedAt);
  const base = { index, ...conditions, milliseconds };
  if (candidate.status === "failed") {
    return {
      ...base,
      outcome: `failed:${candidate.reason}`,
      difficulty: null,
      entry: null,
      symmetryKey: null,
      repairCount: null,
      polishTryCount: null,
      polishKeptCount: null,
    };
  }
  const { assessment } = candidate;
  return {
    ...base,
    outcome:
      assessment.status === "classified"
        ? `L${assessment.difficulty}`
        : assessment.status === "out-of-range"
          ? `out:${assessment.reason}`
          : assessment.status,
    difficulty:
      assessment.status === "classified" ? assessment.difficulty : null,
    entry: encodeNurikabePoolEntry(candidate.problem, candidate.features),
    symmetryKey: getNurikabeSymmetryKey(candidate.problem),
    repairCount: candidate.repairCount,
    polishTryCount: candidate.polishTryCount,
    polishKeptCount: candidate.polishKeptCount,
  };
}

function runWorker(indices: readonly number[]): void {
  for (const index of indices) {
    console.log(JSON.stringify(evaluateCandidate(index)));
  }
}

function listLevelsForSize(size: number): NurikabeDifficulty[] {
  return difficultyLevels
    .map(({ id }) => id)
    .filter(
      (difficulty) =>
        nurikabeLevelCombinations[difficulty].boardSize.minimum <= size &&
        size <= nurikabeLevelCombinations[difficulty].boardSize.maximum,
    );
}

type Selection = {
  levels: Record<NurikabeDifficulty, CandidateRecord[]>;
  /** 採るかを決めた候補（飛ばした条件の候補を除く）。 */
  examined: CandidateRecord[];
  duplicateCount: number;
  nearCount: number;
  /** まだ結果の無い、次に要る候補の番号。全レベルが埋まったら空。 */
  pendingIndices: number[];
};

function createEmptyLevels(): Record<NurikabeDifficulty, CandidateRecord[]> {
  return { "1": [], "2": [], "3": [], "4": [], "5": [] };
}

/**
 * 候補番号の順に、貯めた結果を採るかを決め直す。並列で先に作った候補があっても、採る問題は候補番号の順だけで決まる。
 * 結果の無い候補に当たったら、そこから先で要る候補の番号を `wanted` 個まで返す。
 */
function selectCandidates(
  cache: ReadonlyMap<number, CandidateRecord>,
  perLevel: number,
  wanted: number,
): Selection {
  const levels = createEmptyLevels();
  const examined: CandidateRecord[] = [];
  const symmetryKeys = new Set<string>();
  const nearIndex = createNurikabeNearProblemIndex();
  let duplicateCount = 0;
  let nearCount = 0;
  const pendingIndices: number[] = [];
  function isSizeFull(size: number): boolean {
    return listLevelsForSize(size).every(
      (difficulty) => levels[difficulty].length >= perLevel,
    );
  }
  for (let index = 0; ; index += 1) {
    if (difficultyLevels.every(({ id }) => levels[id].length >= perLevel)) {
      break;
    }
    const { size } = getCandidateConditions(index);
    if (isSizeFull(size)) continue;
    const record = cache.get(index);
    if (record === undefined || pendingIndices.length > 0) {
      if (record === undefined) pendingIndices.push(index);
      if (pendingIndices.length >= wanted) break;
      continue;
    }
    examined.push(record);
    const { difficulty, symmetryKey } = record;
    if (
      difficulty === null ||
      symmetryKey === null ||
      levels[difficulty].length >= perLevel
    ) {
      continue;
    }
    if (symmetryKeys.has(symmetryKey)) {
      duplicateCount += 1;
      continue;
    }
    const { problem } = toNurikabePooledProblem(record.entry!);
    if (nearIndex.hasNear(problem)) {
      nearCount += 1;
      continue;
    }
    symmetryKeys.add(symmetryKey);
    nearIndex.add(problem);
    levels[difficulty].push(record);
  }
  return { levels, examined, duplicateCount, nearCount, pendingIndices };
}

function readCache(cachePath: string): Map<number, CandidateRecord> {
  const cache = new Map<number, CandidateRecord>();
  if (!existsSync(cachePath)) return cache;
  for (const line of readFileSync(cachePath, "utf8").split("\n")) {
    if (line.length === 0) continue;
    const record = JSON.parse(line) as CandidateRecord;
    if (record.entry !== null && record.entry.length !== 5) {
      throw new Error(
        `${cachePath} の候補 ${record.index} は問題集の項目の形が今と違う（読みの量を持たない）。--cache で別のファイルを渡して作り直す`,
      );
    }
    cache.set(record.index, record);
  }
  return cache;
}

async function runChunk(
  indices: readonly number[],
): Promise<CandidateRecord[]> {
  const worker = Bun.spawn(
    [
      process.execPath,
      Bun.fileURLToPath(import.meta.url),
      "--worker",
      indices.join(","),
    ],
    { stdout: "pipe", stderr: "inherit" },
  );
  const output = await new Response(worker.stdout).text();
  if ((await worker.exited) !== 0) {
    throw new Error(`Worker failed for candidates ${indices.join(",")}`);
  }
  return output
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line) as CandidateRecord);
}

function quantile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return Number.NaN;
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.min(lower + 1, sorted.length - 1);
  return (
    sorted[lower]! + (sorted[upper]! - sorted[lower]!) * (position - lower)
  );
}

function describeDistribution(values: readonly number[]): string {
  if (values.length === 0) return "-";
  const sorted = [...values].sort((left, right) => left - right);
  const format = (value: number) => String(Math.round(value * 100) / 100);
  return `${format(quantile(sorted, 0.1))}/${format(quantile(sorted, 0.5))}/${format(quantile(sorted, 0.9))} (${format(sorted[0]!)}〜${format(sorted.at(-1)!)})`;
}

function formatCounts(values: readonly (string | number)[]): string {
  const counts = new Map<string | number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([value, count]) => `${value}:${count}`)
    .join(" ");
}

function formatPoolJson(
  levels: Record<NurikabeDifficulty, readonly NurikabeProblemPoolEntry[]>,
): string {
  const lines = [
    "{",
    `  "generatorVersion": "${NURIKABE_GENERATOR_VERSION}",`,
    '  "levels": {',
  ];
  difficultyLevels.forEach(({ id }, levelIndex) => {
    lines.push(`    "${id}": [`);
    levels[id].forEach((entry, index) => {
      lines.push(
        `      ${JSON.stringify(entry)}${index < levels[id].length - 1 ? "," : ""}`,
      );
    });
    lines.push(`    ]${levelIndex < difficultyLevels.length - 1 ? "," : ""}`);
  });
  lines.push("  }", "}", "");
  return lines.join("\n");
}

function describeSize(json: string): string {
  return `problem-pool.json: ${(json.length / 1024).toFixed(1)} KB / gzip ${(gzipSync(json, { level: 9 }).length / 1024).toFixed(1)} KB`;
}

function describeSupply(selection: Selection, perLevel: number): string[] {
  const report: string[] = [];
  for (const { id: difficulty } of difficultyLevels) {
    const { minimum, maximum } =
      nurikabeLevelCombinations[difficulty].boardSize;
    const inRange = selection.examined.filter(
      ({ size }) => minimum <= size && size <= maximum,
    );
    const hits = inRange.filter((record) => record.difficulty === difficulty);
    const cpuSeconds =
      inRange.reduce((sum, record) => sum + record.milliseconds, 0) / 1000;
    const selected = selection.levels[difficulty];
    report.push(
      `## レベル ${difficulty}: ${selected.length}/${perLevel}問`,
      `  盤 ${minimum}〜${maximum} の調べた候補 ${inRange.length} / このレベルに分類 ${hits.length} (${((hits.length / Math.max(1, inRange.length)) * 100).toFixed(1)}%) / 1問あたり CPU ${(cpuSeconds / Math.max(1, selected.length)).toFixed(2)}s`,
      `  盤の大きさ: ${formatCounts(selected.map(({ size }) => size))}`,
      `  島の上限×伸ばす確率: ${formatCounts(selected.map(({ islandSizeLimit, growProbability }) => `${islandSizeLimit}/${growProbability}`))}`,
      `  直した回数 10/50/90: ${describeDistribution(selected.map(({ repairCount }) => repairCount ?? 0))}`,
    );
  }
  const bySize = new Map<number, CandidateRecord[]>();
  for (const record of selection.examined) {
    bySize.set(record.size, [...(bySize.get(record.size) ?? []), record]);
  }
  report.push("## 盤の大きさごとの候補");
  for (const [size, records] of [...bySize].sort(
    ([left], [right]) => left - right,
  )) {
    const sorted = records
      .map(({ milliseconds }) => milliseconds)
      .sort((a, b) => a - b);
    report.push(
      `  ${size}×${size}: ${records.length}候補 / 1候補 ms p50 ${Math.round(quantile(sorted, 0.5))} p95 ${Math.round(quantile(sorted, 0.95))} / ${formatCounts(records.map(({ outcome }) => outcome))}`,
    );
  }
  report.push(
    `回転・反転の重複で除いた候補: ${selection.duplicateCount} / 近い問題（数字の置き方が ${NURIKABE_NEAR_CLUE_DIFFERENCE} マス以下しか違わない）で除いた候補: ${selection.nearCount}`,
  );
  return report;
}

async function runGenerate(): Promise<void> {
  const perLevel = readPositiveInteger("per-level", defaultPerLevel);
  const jobs = Math.max(1, readPositiveInteger("jobs", defaultJobs));
  const cachePath =
    readOption("cache") ??
    path.join(tmpdir(), "nurikabe-problem-pool", "candidates.jsonl");
  mkdirSync(path.dirname(cachePath), { recursive: true });
  const cache = readCache(cachePath);
  const startedAt = performance.now();
  const inFlight = new Set<number>();
  // 候補番号の順に要る候補を、空いたワーカーから順に渡す。採るかは候補番号の順だけで決まるので、終わる順に依らない。
  async function runWorkerLoop(): Promise<void> {
    for (;;) {
      const { pendingIndices, levels } = selectCandidates(
        cache,
        perLevel,
        inFlight.size + workerChunkSize,
      );
      const chunk = pendingIndices
        .filter((index) => !inFlight.has(index))
        .slice(0, workerChunkSize);
      if (chunk.length === 0) {
        if (pendingIndices.length === 0) return;
        await Bun.sleep(200);
        continue;
      }
      for (const index of chunk) inFlight.add(index);
      const records = await runChunk(chunk);
      appendFileSync(
        cachePath,
        records.map((record) => `${JSON.stringify(record)}\n`).join(""),
      );
      for (const record of records) {
        cache.set(record.index, record);
        inFlight.delete(record.index);
      }
      const filled = difficultyLevels
        .map(({ id }) => levels[id].length)
        .join("/");
      console.error(
        `候補 ${cache.size} (${((performance.now() - startedAt) / 1000).toFixed(0)}s) 採った ${filled}`,
      );
    }
  }
  await Promise.all(Array.from({ length: jobs }, runWorkerLoop));
  const selection = selectCandidates(cache, perLevel, 1);
  const levels = {} as Record<NurikabeDifficulty, NurikabeProblemPoolEntry[]>;
  for (const { id } of difficultyLevels) {
    levels[id] = selection.levels[id].map(({ entry }) => entry!);
  }
  const json = formatPoolJson(levels);
  writeFileSync(outputPath, json);
  console.log(
    [
      ...describeSupply(selection, perLevel),
      `全体: ${((performance.now() - startedAt) / 1000).toFixed(1)}s (wall, jobs=${jobs}) / 候補 ${cache.size} / ${describeSize(json)}`,
    ].join("\n"),
  );
}

type VerifiedProblem = {
  difficulty: NurikabeDifficulty;
  index: number;
  failure: string | null;
  features: NurikabeReadingFeatures | null;
  width: number;
  clueCount: number;
  maximumClue: number;
  ones: number;
  bigClues: number;
  clueSum: number;
  seaCellCount: number;
  naive: { solvedShare: number; undoMedian: number } | null;
};

function verifyProblem(
  difficulty: NurikabeDifficulty,
  index: number,
  naivePerLevel: number,
): VerifiedProblem {
  const entry = listNurikabePoolEntries(difficulty)[index]!;
  const { problem, workload } = toNurikabePooledProblem(entry);
  const clues = problem.clues.filter((clue) => clue !== null);
  const analysis = analyzeNurikabeDifficulty(problem);
  const assessment = assessNurikabeDifficulty(analysis);
  const solutionCount = countNurikabeSolutions(problem);
  let failure: string | null = null;
  if (analysis.status !== "analyzed") {
    failure = `読むモデルで解き切れない (${analysis.status})`;
  } else if (solutionCount !== 1) {
    failure = `答えの数が1でない (${solutionCount ?? "数え切れない"})`;
  } else if (
    assessment.status !== "classified" ||
    assessment.difficulty !== difficulty
  ) {
    failure = `分類がレベルと違う (${JSON.stringify(assessment)})`;
  } else if (
    analysis.features.longTrialChainMaximum > NURIKABE_LONG_TRIAL_ROUNDS
  ) {
    failure = `長い仮置きで決めたマスに、矛盾まで ${NURIKABE_LONG_TRIAL_ROUNDS} 段を超えるものがある (${analysis.features.longTrialChainMaximum})`;
  } else if (
    workload.roundCount !== analysis.features.roundCount ||
    workload.hardRoundCount !== analysis.features.hardRoundCount
  ) {
    failure = `項目の読みの量が解き直した値と違う (項目 ${workload.roundCount}/${workload.hardRoundCount}、解き直し ${analysis.features.roundCount}/${analysis.features.hardRoundCount})`;
  }
  let naive: VerifiedProblem["naive"] = null;
  if (index < naivePerLevel) {
    const runs = Array.from({ length: naiveRunCount }, (_, run) =>
      playNurikabeByTrial(
        problem,
        createProblemSeededRandom(`nurikabe-naive-${entry[2]}-${run}`),
      ),
    );
    const undoCounts = runs
      .map(({ undoCount }) => undoCount)
      .sort((left, right) => left - right);
    naive = {
      solvedShare: runs.filter(({ solved }) => solved).length / naiveRunCount,
      undoMedian: quantile(undoCounts, 0.5),
    };
  }
  return {
    difficulty,
    index,
    failure,
    features: analysis.status === "analyzed" ? analysis.features : null,
    width: measureNurikabeScale(problem).width,
    clueCount: clues.length,
    maximumClue: Math.max(...clues),
    ones: clues.filter((clue) => clue === 1).length,
    bigClues: clues.filter((clue) => clue >= 5).length,
    clueSum: clues.reduce((sum, clue) => sum + clue, 0),
    seaCellCount: workload.seaCellCount,
    naive,
  };
}

function runVerifyWorker(args: readonly string[]): void {
  const [jobIndex, jobCount, naivePerLevel] = args.map(Number);
  let position = 0;
  for (const { id: difficulty } of difficultyLevels) {
    listNurikabePoolEntries(difficulty).forEach((_, index) => {
      if (position % jobCount! === jobIndex) {
        console.log(
          JSON.stringify(verifyProblem(difficulty, index, naivePerLevel!)),
        );
      }
      position += 1;
    });
  }
}

function spearman(xs: readonly number[], ys: readonly number[]): number {
  function rank(values: readonly number[]): number[] {
    const order = values
      .map((value, index) => ({ value, index }))
      .sort((left, right) => left.value - right.value);
    const ranks = new Array<number>(values.length).fill(0);
    for (let start = 0; start < order.length; ) {
      let end = start;
      while (
        end + 1 < order.length &&
        order[end + 1]!.value === order[start]!.value
      )
        end += 1;
      for (let position = start; position <= end; position += 1) {
        ranks[order[position]!.index] = (start + end) / 2;
      }
      start = end + 1;
    }
    return ranks;
  }
  const rx = rank(xs);
  const ry = rank(ys);
  const mean = (values: number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  const mx = mean(rx);
  const my = mean(ry);
  let numerator = 0;
  let sx = 0;
  let sy = 0;
  rx.forEach((value, index) => {
    numerator += (value - mx) * (ry[index]! - my);
    sx += (value - mx) ** 2;
    sy += (ry[index]! - my) ** 2;
  });
  return numerator / Math.sqrt(sx * sy);
}

function describeVerified(results: readonly VerifiedProblem[]): string[] {
  const report: string[] = [];
  const byLevel = new Map<NurikabeDifficulty, VerifiedProblem[]>();
  for (const result of results) {
    byLevel.set(result.difficulty, [
      ...(byLevel.get(result.difficulty) ?? []),
      result,
    ]);
  }
  function row(
    label: string,
    pick: (result: VerifiedProblem) => number | null,
  ): string {
    return `  ${label}: ${difficultyLevels
      .map(({ id }) =>
        describeDistribution(
          (byLevel.get(id) ?? []).flatMap((result) => {
            const value = pick(result);
            return value === null ? [] : [value];
          }),
        ),
      )
      .join(" | ")}`;
  }
  report.push(
    "## レベルごとの分布（10/50/90 (最小〜最大)、L1 | L2 | L3 | L4 | L5）",
    row("盤の一辺", ({ width }) => width),
    row("段の数", ({ features }) => features?.roundCount ?? null),
    row(
      "上の段の数（段3以上）",
      ({ features }) => features?.hardRoundCount ?? null,
    ),
    row("細い局面", ({ features }) => features?.thinRoundCount ?? null),
    row("入口の割合", ({ features }) =>
      features ? features.entryCellCount / features.initialUnknownCount : null,
    ),
    row(
      "決める空白の数",
      ({ features }) => features?.initialUnknownCount ?? null,
    ),
    row("塗る海のマスの数", ({ seaCellCount }) => seaCellCount),
    row("数字の数", ({ clueCount }) => clueCount),
    row("最大の数字", ({ maximumClue }) => maximumClue),
    row("数字の平均", ({ clueSum, clueCount }) => clueSum / clueCount),
    row("5以上の数字の数", ({ bigClues }) => bigClues),
    row("長い仮置きの長さ（L5）", ({ features }) =>
      features && features.maximumTier === 6
        ? features.longTrialChainMaximum
        : null,
    ),
    row(
      "形の数え上げの打ち切り",
      ({ features }) => features?.shapeAbortCount ?? null,
    ),
    row("素朴な解き方で解けた割合", ({ naive }) => naive?.solvedShare ?? null),
    row(
      "素朴な解き方の戻した回数（中央値）",
      ({ naive }) => naive?.undoMedian ?? null,
    ),
  );
  report.push("## 段を1回以上使う問題の割合（%、段1〜6）");
  for (const { id } of difficultyLevels) {
    const level = byLevel.get(id) ?? [];
    report.push(
      `  L${id}: ${nurikabeReadingTiers
        .map((tier) =>
          Math.round(
            (level.filter(
              ({ features }) => (features?.roundCountByTier[tier] ?? 0) > 0,
            ).length /
              Math.max(1, level.length)) *
              100,
          ),
        )
        .join(" / ")}`,
    );
  }
  report.push("## 盤の大きさごとの上の段の数の中央値（同じレベルの中）");
  for (const { id } of difficultyLevels) {
    const level = byLevel.get(id) ?? [];
    const sizes = [...new Set(level.map(({ width }) => width))].sort(
      (a, b) => a - b,
    );
    report.push(
      `  L${id}: ${sizes
        .map((size) => {
          const values = level
            .filter(({ width }) => width === size)
            .map(({ features }) => features?.hardRoundCount ?? 0)
            .sort((a, b) => a - b);
          return `${size}×${size} ${quantile(values, 0.5)}（${values.length}問）`;
        })
        .join("、")}`,
    );
  }
  report.push("## 最大の数字の分布");
  for (const { id } of difficultyLevels) {
    const level = byLevel.get(id) ?? [];
    const fours = level.filter(({ maximumClue }) => maximumClue === 4).length;
    report.push(
      `  L${id}: ${formatCounts(level.map(({ maximumClue }) => maximumClue))}（4 の割合 ${((fours / Math.max(1, level.length)) * 100).toFixed(1)}%）`,
    );
  }
  const ones = results.reduce((sum, { ones }) => sum + ones, 0);
  const clueTotal = results.reduce((sum, { clueCount }) => sum + clueCount, 0);
  const levelNumbers = results.map(({ difficulty }) => Number(difficulty));
  report.push(
    `数字の 1 の割合: ${((ones / clueTotal) * 100).toFixed(1)}%`,
    `盤の一辺とレベルの順位相関: ${spearman(
      results.map(({ width }) => width),
      levelNumbers,
    ).toFixed(3)}`,
    `決める空白の数とレベルの順位相関: ${spearman(
      results.map(({ features }) => features?.initialUnknownCount ?? 0),
      levelNumbers,
    ).toFixed(3)}`,
  );
  return report;
}

function measureSelection(): string {
  const durations: number[] = [];
  for (const { id: difficulty } of difficultyLevels) {
    for (let index = 0; index < 2000; index += 1) {
      const startedAt = performance.now();
      selectNurikabeProblemForDifficulty(difficulty, `measure-${index}`);
      durations.push(performance.now() - startedAt);
    }
  }
  durations.sort((left, right) => left - right);
  const mean =
    durations.reduce((sum, duration) => sum + duration, 0) / durations.length;
  return `選択+復元 ${durations.length}回: mean=${mean.toFixed(3)}ms p99=${quantile(durations, 0.99).toFixed(3)}ms`;
}

async function runVerify(): Promise<void> {
  const jobs = Math.max(1, readPositiveInteger("jobs", defaultJobs));
  const naivePerLevel = readPositiveInteger("naive", defaultNaivePerLevel);
  const startedAt = performance.now();
  const outputs = await Promise.all(
    Array.from({ length: jobs }, async (_, jobIndex) => {
      const worker = Bun.spawn(
        [
          process.execPath,
          Bun.fileURLToPath(import.meta.url),
          "--verify-worker",
          String(jobIndex),
          String(jobs),
          String(naivePerLevel),
        ],
        { stdout: "pipe", stderr: "inherit" },
      );
      const output = await new Response(worker.stdout).text();
      if ((await worker.exited) !== 0) {
        throw new Error(`Verify worker ${jobIndex} failed`);
      }
      return output;
    }),
  );
  const results = outputs
    .join("\n")
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line) as VerifiedProblem);
  const failures = results.filter(({ failure }) => failure !== null);

  // 回転・反転の重複と各レベルの件数は、問題集の全問の組から数え直す。
  const symmetryKeys = new Set<string>();
  let duplicateCount = 0;
  const levelCounts: string[] = [];
  const levels = {} as Record<
    NurikabeDifficulty,
    readonly NurikabeProblemPoolEntry[]
  >;
  const problemsBySize = new Map<string, NurikabeProblem[]>();
  for (const { id: difficulty } of difficultyLevels) {
    levels[difficulty] = listNurikabePoolEntries(difficulty);
    levelCounts.push(`L${difficulty} ${levels[difficulty].length}`);
    for (const entry of levels[difficulty]) {
      const { problem } = toNurikabePooledProblem(entry);
      const key = getNurikabeSymmetryKey(problem);
      if (symmetryKeys.has(key)) duplicateCount += 1;
      symmetryKeys.add(key);
      const sizeKey = `${problem.width}x${problem.height}`;
      problemsBySize.set(sizeKey, [
        ...(problemsBySize.get(sizeKey) ?? []),
        problem,
      ]);
    }
  }
  // 近い問題は、同じ大きさの全問の組を、回転・反転した8通りと1組ずつ比べて数え直す。
  let nearPairCount = 0;
  for (const problems of problemsBySize.values()) {
    const variants = problems.map(listNurikabeSymmetricClues);
    problems.forEach((problem, index) => {
      for (let other = index + 1; other < problems.length; other += 1) {
        if (
          variants[other]!.some(
            (clues) =>
              countNurikabeClueDifference(problem.clues, clues) <=
              NURIKABE_NEAR_CLUE_DIFFERENCE,
          )
        ) {
          nearPairCount += 1;
        }
      }
    });
  }
  const countMismatch = difficultyLevels.some(
    ({ id }) => levels[id].length !== defaultPerLevel,
  );
  console.log(
    `${results.length}問を検証 (${((performance.now() - startedAt) / 1000).toFixed(1)}s, jobs=${jobs}): 不合格 ${failures.length} / 回転・反転の重複 ${duplicateCount} / 近い問題 ${nearPairCount}組 / 件数 ${levelCounts.join("・")}`,
  );
  for (const failure of failures) {
    console.log(
      `  レベル ${failure.difficulty} の ${failure.index + 1}番: ${failure.failure}`,
    );
  }
  console.log(describeVerified(results).join("\n"));
  console.log(describeSize(formatPoolJson(levels)));
  console.log(measureSelection());
  if (
    failures.length > 0 ||
    duplicateCount > 0 ||
    nearPairCount > 0 ||
    countMismatch
  ) {
    process.exitCode = 1;
  }
}

if (Bun.argv.includes("--help")) {
  console.log(usage);
} else if (Bun.argv.includes("--worker")) {
  runWorker(Bun.argv[Bun.argv.indexOf("--worker") + 1]!.split(",").map(Number));
} else if (Bun.argv.includes("--verify-worker")) {
  runVerifyWorker(Bun.argv.slice(Bun.argv.indexOf("--verify-worker") + 1));
} else if (Bun.argv.includes("--verify")) {
  await runVerify();
} else {
  await runGenerate();
}
