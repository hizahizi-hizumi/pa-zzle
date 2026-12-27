import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { MinesweeperDifficultyAnalysis } from "@/games/minesweeper/problem/difficulty-analysis";
import { minesweeperDeductionLevels } from "@/games/minesweeper/problem/generation/human-solver";
import { generateMinesweeperProblem } from "@/games/minesweeper/problem/generator";
import type { MinesweeperStartCellPlacement } from "@/games/minesweeper/problem/problem";
import { formatCsv } from "../toolkit/csv";
import { writeJsonLines } from "../toolkit/jsonl";
import { readToolOptions } from "../toolkit/options";
import { correlateEnoughRanks, exceedingQuantile } from "../toolkit/statistics";
import { defineWorkers, isWorkerProcess } from "../toolkit/workers";

const usage = `Usage: bun run --cwd problem-pools analyze minesweeper --output <path-prefix> [options]

Options:
  --sizes <RxC,...>        盤面サイズの集合 (default: 9x9,12x10,16x12)
  --densities <d,...>      地雷密度の集合 (default: 0.12,0.15,0.18,0.21)
  --seeds <n>              条件ごとの seed 数 (default: 200)
  --start <random|center>  開始マスの決め方 (default: random)
  --jobs <n>               並列ワーカー数 (default: 1)
  --output <path-prefix>   <path-prefix>.jsonl と <path-prefix>.csv へ出力する`;

const options = readToolOptions(usage, {
  values: ["jobs", "sizes", "densities", "seeds", "start", "output"],
});

type CorpusCondition = {
  rows: number;
  columns: number;
  mineCount: number;
  startCellPlacement: MinesweeperStartCellPlacement;
};

type CorpusTask = CorpusCondition & { index: number };

type CorpusRecord = {
  seed: string;
  rows: number;
  columns: number;
  mineCount: number;
  startCellPlacement: MinesweeperStartCellPlacement;
  analysisMilliseconds: number;
  difficultyAnalysis: MinesweeperDifficultyAnalysis;
};

type FlatRecord = Record<string, string | number | boolean | null>;

function parseSizes(value: string): { rows: number; columns: number }[] {
  return value.split(",").map((size) => {
    const match = /^(\d+)x(\d+)$/.exec(size.trim());
    if (!match) {
      throw new RangeError(`Invalid board size: ${size}`);
    }
    return { rows: Number(match[1]), columns: Number(match[2]) };
  });
}

function parseDensities(value: string): number[] {
  return value.split(",").map((density) => {
    const parsed = Number(density);
    if (!(parsed > 0 && parsed < 1)) {
      throw new RangeError(`Invalid density: ${density}`);
    }
    return parsed;
  });
}

function parseStartCellPlacement(
  value: string | undefined,
): MinesweeperStartCellPlacement {
  if (value === undefined || value === "random" || value === "center") {
    return value ?? "random";
  }
  throw new RangeError(`Invalid start cell placement: ${value}`);
}

function createSeed({ rows, columns, mineCount, index }: CorpusTask): string {
  return `ms-${rows}x${columns}-${mineCount}-${index}`;
}

function analyzeTask(task: CorpusTask): CorpusRecord {
  const seed = createSeed(task);
  const startedAt = performance.now();
  const generated = generateMinesweeperProblem({
    seed,
    conditions: {
      rows: task.rows,
      columns: task.columns,
      mineCount: task.mineCount,
      startCellPlacement: task.startCellPlacement,
    },
    maximumAttempts: 1,
  });

  return {
    seed,
    rows: task.rows,
    columns: task.columns,
    mineCount: task.mineCount,
    startCellPlacement: task.startCellPlacement,
    analysisMilliseconds:
      Math.round((performance.now() - startedAt) * 100) / 100,
    difficultyAnalysis: generated.difficultyAnalysis,
  };
}

const workers = defineWorkers(import.meta.url, { analyzeTask });

function flattenRecord(record: CorpusRecord): FlatRecord {
  const analysis = record.difficultyAnalysis;
  const flat: FlatRecord = {
    seed: record.seed,
    rows: record.rows,
    columns: record.columns,
    startCellPlacement: record.startCellPlacement,
    analysisMilliseconds: record.analysisMilliseconds,
    status: analysis.status,
    reason: analysis.status === "unsupported" ? analysis.reason : null,
    ...analysis.scale,
  };
  if (analysis.status !== "analyzed") {
    return flat;
  }

  const { roundCountByDeductionLevel, ...features } = analysis.features;
  for (const level of minesweeperDeductionLevels) {
    flat[`level${level}RoundCount`] = roundCountByDeductionLevel[level];
  }
  return { ...flat, ...features };
}

function numericValue(value: FlatRecord[string] | undefined): number | null {
  if (typeof value === "number") {
    return value;
  }
  if (typeof value === "boolean") {
    return value ? 1 : 0;
  }
  return null;
}

function formatNumber(value: number | null): string {
  return value === null ? "-" : String(Math.round(value * 1000) / 1000);
}

const scaleColumns = [
  "cellCount",
  "mineCount",
  "mineDensity",
  "initialRevealedCellCount",
  "safeCellCountToReveal",
] as const;

function printStatusSummary(records: readonly FlatRecord[]): void {
  const groups = new Map<string, Map<string, number>>();
  for (const record of records) {
    const groupKey = `${record.rows}x${record.columns} mines=${record.mineCount}`;
    const statusKey =
      record.reason === null
        ? String(record.status)
        : `${record.status}:${record.reason}`;
    const group = groups.get(groupKey) ?? new Map<string, number>();
    group.set(statusKey, (group.get(statusKey) ?? 0) + 1);
    groups.set(groupKey, group);
  }

  console.log("## 状態の内訳");
  for (const [groupKey, statuses] of groups) {
    const total = [...statuses.values()].reduce((sum, count) => sum + count, 0);
    const parts = [...statuses.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(
        ([status, count]) =>
          `${status}=${count} (${Math.round((count / total) * 1000) / 10}%)`,
      );
    console.log(`${groupKey}: ${parts.join(", ")}`);
  }
}

function listFeatureColumns(records: readonly FlatRecord[]): string[] {
  const excluded = new Set<string>([
    "seed",
    "rows",
    "columns",
    "startCellPlacement",
    "status",
    "reason",
    "analysisMilliseconds",
    ...scaleColumns,
  ]);
  return [...new Set(records.flatMap((record) => Object.keys(record)))].filter(
    (column) => !excluded.has(column),
  );
}

function printFeatureSummary(records: readonly FlatRecord[]): void {
  const analyzed = records.filter((record) => record.status === "analyzed");
  console.log(`\n## 特徴量の分布 (analyzed ${analyzed.length}件)`);
  console.log("feature\tmin\tp25\tmedian\tp75\tmax\tmean");
  for (const column of listFeatureColumns(analyzed)) {
    const values = analyzed
      .map((record) => numericValue(record[column]))
      .filter((value) => value !== null)
      .sort((left, right) => left - right);
    if (values.length === 0) {
      continue;
    }
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    console.log(
      [
        column,
        ...[0, 0.25, 0.5, 0.75, 1].map((ratio) =>
          formatNumber(exceedingQuantile(values, ratio)),
        ),
        formatNumber(mean),
      ].join("\t"),
    );
  }

  const usages = new Map<string, number>();
  for (const record of analyzed) {
    const usage = String(record.totalMineCountUsage);
    usages.set(usage, (usages.get(usage) ?? 0) + 1);
  }
  console.log(
    `totalMineCountUsage: ${[...usages.entries()].map(([usage, count]) => `${usage}=${count}`).join(", ")}`,
  );

  console.log("\n## 規模指標との Spearman 相関 (analyzed)");
  console.log(["feature", ...scaleColumns].join("\t"));
  for (const column of listFeatureColumns(analyzed)) {
    const pairs = analyzed.flatMap((record) => {
      const value = numericValue(record[column]);
      return value === null ? [] : [{ record, value }];
    });
    if (pairs.length === 0) {
      continue;
    }
    const featureValues = pairs.map((pair) => pair.value);
    const correlations = scaleColumns.map((scaleColumn) =>
      formatNumber(
        correlateEnoughRanks(
          featureValues,
          pairs.map((pair) => numericValue(pair.record[scaleColumn]) ?? 0),
        ),
      ),
    );
    console.log([column, ...correlations].join("\t"));
  }

  const times = records
    .map((record) => Number(record.analysisMilliseconds))
    .sort((left, right) => left - right);
  console.log(
    `\n## 1問あたりの生成・分析時間 (ms): mean=${formatNumber(times.reduce((sum, time) => sum + time, 0) / times.length)} median=${formatNumber(exceedingQuantile(times, 0.5))} p95=${formatNumber(exceedingQuantile(times, 0.95))} max=${formatNumber(times.at(-1) ?? null)}`,
  );
}

function createTasks(): CorpusTask[] {
  const sizes = parseSizes(options.read("sizes") ?? "9x9,12x10,16x12");
  const densities = parseDensities(
    options.read("densities") ?? "0.12,0.15,0.18,0.21",
  );
  const seedCount = options.readPositiveInteger("seeds", 200);
  const startCellPlacement = parseStartCellPlacement(options.read("start"));
  const conditions = new Map<string, CorpusCondition>();
  for (const { rows, columns } of sizes) {
    for (const density of densities) {
      const mineCount = Math.round(rows * columns * density);
      conditions.set(`${rows}x${columns}-${mineCount}`, {
        rows,
        columns,
        mineCount,
        startCellPlacement,
      });
    }
  }
  return [...conditions.values()].flatMap((condition) =>
    Array.from({ length: seedCount }, (_, index) => ({ ...condition, index })),
  );
}

async function runMain(): Promise<void> {
  const outputPrefix = options.read("output");
  if (!outputPrefix) {
    console.log(usage);
    process.exitCode = 1;
    return;
  }

  const jobCount = options.readPositiveInteger("jobs", 1);
  const records = await workers.runInProcesses(
    "analyzeTask",
    createTasks(),
    jobCount,
  );

  mkdirSync(dirname(outputPrefix), { recursive: true });
  writeJsonLines(`${outputPrefix}.jsonl`, records);
  const flatRecords = records.map(flattenRecord);
  writeFileSync(`${outputPrefix}.csv`, formatCsv(flatRecords));

  console.log(
    `${records.length}件を ${outputPrefix}.jsonl / .csv へ出力しました\n`,
  );
  printStatusSummary(flatRecords);
  printFeatureSummary(flatRecords);
}
if (isWorkerProcess()) {
  await workers.serve();
} else {
  await runMain();
}
