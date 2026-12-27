import { difficultyLevels } from "@/games/difficulty";
import {
  assessMinesweeperDifficulty,
  classifyMinesweeperInferenceDifficulty,
  listMinesweeperDifficultyBoardConditions,
  type MinesweeperDifficulty,
  type MinesweeperDifficultyAssessment,
} from "@/games/minesweeper/difficulty";
import { generateMinesweeperProblem } from "@/games/minesweeper/problem/generator";
import { hashProblemSeed } from "@/games/problem-seed";
import { countOccurrences } from "../toolkit/counts";
import { readToolOptions } from "../toolkit/options";
import { exceedingQuantile } from "../toolkit/statistics";
import { defineWorkers, isWorkerProcess } from "../toolkit/workers";

const usage = `Usage: bun run --cwd problem-pools analyze minesweeper-supply [options]

各難易度の盤面範囲から生成条件を一様に選んで候補を1つずつ作り、難易度判定での採用率と採用にかかる時間を測る。

Options:
  --candidates <n>        難易度ごとの候補数 (default: 2000)
  --difficulties <d,...>  測る難易度 (default: 1,2,3,4,5)
  --jobs <n>              並列ワーカー数 (default: 1)`;

const options = readToolOptions(usage, {
  values: ["difficulties", "candidates", "jobs"],
});

type SupplyTask = { difficulty: MinesweeperDifficulty; index: number };

type SupplyRecord = SupplyTask & {
  rows: number;
  columns: number;
  mineCount: number;
  milliseconds: number;
  assessment: MinesweeperDifficultyAssessment;
  roundCount: number | null;
  initialRevealedSafeCellRatio: number;
  /** 軽すぎ・盤面範囲外で除外した候補について、推論だけで決まる難易度。 */
  inferenceDifficulty: MinesweeperDifficulty | null;
};

function readDifficulties(): MinesweeperDifficulty[] {
  const value = options.read("difficulties");
  if (value === undefined) {
    return difficultyLevels.map((difficulty) => difficulty.id);
  }
  return value.split(",").map((id) => {
    const difficulty = difficultyLevels.find(
      (candidate) => candidate.id === id.trim(),
    );
    if (!difficulty) {
      throw new RangeError(`Invalid difficulty: ${id}`);
    }
    return difficulty.id;
  });
}

function createTasks(): SupplyTask[] {
  const candidateCount = options.readPositiveInteger("candidates", 2000);
  return readDifficulties().flatMap((difficulty) =>
    Array.from({ length: candidateCount }, (_, index) => ({
      difficulty,
      index,
    })),
  );
}

/** 候補番号から決定的に [0, 1) の値を作る。 */
function hashToUnit(text: string): number {
  return hashProblemSeed(text) / 0x1_0000_0000;
}

/** 盤面サイズを一様に選び、そのサイズで密度範囲に入る地雷数を一様に選ぶ。 */
function chooseCondition({ difficulty, index }: SupplyTask) {
  const conditions = listMinesweeperDifficultyBoardConditions(difficulty);
  const sizes = [
    ...new Map(
      conditions.map((condition) => [
        `${condition.rows}x${condition.columns}`,
        condition,
      ]),
    ).keys(),
  ];
  const size =
    sizes[Math.floor(hashToUnit(`size:${difficulty}:${index}`) * sizes.length)];
  const mineCountChoices = conditions.filter(
    (condition) => `${condition.rows}x${condition.columns}` === size,
  );
  return mineCountChoices[
    Math.floor(
      hashToUnit(`mines:${difficulty}:${index}`) * mineCountChoices.length,
    )
  ]!;
}

function analyzeTask(task: SupplyTask): SupplyRecord {
  const { rows, columns, mineCount } = chooseCondition(task);
  const startedAt = performance.now();
  const generated = generateMinesweeperProblem({
    seed: `supply-${task.difficulty}-${task.index}`,
    conditions: { rows, columns, mineCount, startCellPlacement: "random" },
    maximumAttempts: 1,
  });
  const analysis = generated.difficultyAnalysis;
  const assessment = assessMinesweeperDifficulty(analysis, { rows, columns });
  const milliseconds = performance.now() - startedAt;
  const inferenceDifficulty =
    assessment.status === "out-of-range" && analysis.status === "analyzed"
      ? classifyMinesweeperInferenceDifficulty(analysis.features)
      : null;

  return {
    ...task,
    rows,
    columns,
    mineCount,
    milliseconds,
    assessment,
    roundCount:
      analysis.status === "analyzed" ? analysis.features.roundCount : null,
    initialRevealedSafeCellRatio: analysis.scale.initialRevealedSafeCellRatio,
    inferenceDifficulty,
  };
}

const workers = defineWorkers(import.meta.url, { analyzeTask });

function formatAssessment(record: SupplyRecord): string {
  const { assessment } = record;
  switch (assessment.status) {
    case "classified":
      return `classified:${assessment.difficulty}`;
    case "out-of-range":
      return `out-of-range:${assessment.reason}:inference${record.inferenceDifficulty}`;
    case "unsupported":
      return `unsupported:${assessment.reason}`;
    case "invalid":
      return "invalid";
  }
}

function formatPercent(count: number, total: number): string {
  return `${Math.round((count / total) * 1000) / 10}%`;
}

function formatCounts(values: readonly (string | number)[]): string {
  return countOccurrences(values, { numeric: true })
    .map(
      ([value, count]) =>
        `${value}=${count} (${formatPercent(count, values.length)})`,
    )
    .join(", ");
}

function isAccepted(record: SupplyRecord): boolean {
  return (
    record.assessment.status === "classified" &&
    record.assessment.difficulty === record.difficulty
  );
}

function printDifficultySummary(
  difficulty: MinesweeperDifficulty,
  records: readonly SupplyRecord[],
): void {
  const accepted = records.filter(isAccepted);
  const totalMilliseconds = records.reduce(
    (sum, record) => sum + record.milliseconds,
    0,
  );
  const candidateMilliseconds = records
    .map((record) => record.milliseconds)
    .sort((left, right) => left - right);
  const roundCounts = accepted
    .map((record) => record.roundCount ?? 0)
    .sort((left, right) => left - right);

  console.log(`\n## 難易度 ${difficulty}`);
  console.log(
    `採用 ${accepted.length}/${records.length} (${formatPercent(accepted.length, records.length)})`,
  );
  console.log(
    `1採用あたり ${accepted.length === 0 ? "-" : Math.round(totalMilliseconds / accepted.length)}ms / 1候補 mean=${Math.round(totalMilliseconds / records.length)}ms p95=${Math.round(exceedingQuantile(candidateMilliseconds, 0.95))}ms max=${Math.round(candidateMilliseconds.at(-1) ?? 0)}ms`,
  );
  console.log(`判定の内訳: ${formatCounts(records.map(formatAssessment))}`);
  const tooLight = records.filter(
    (record) =>
      record.assessment.status === "out-of-range" &&
      record.assessment.reason === "too-light",
  );
  if (tooLight.length > 0) {
    console.log(
      `軽すぎの理由: ラウンド数<6=${tooLight.filter((record) => (record.roundCount ?? 0) < 6).length}, 初期開示>0.6=${tooLight.filter((record) => record.initialRevealedSafeCellRatio > 0.6).length} (重複あり)`,
    );
  }
  if (accepted.length === 0) {
    return;
  }
  console.log(
    `採用問題の盤面: ${formatCounts(accepted.map((record) => `${record.rows}x${record.columns}`))}`,
  );
  console.log(
    `採用問題の地雷数: ${formatCounts(accepted.map((record) => record.mineCount))}`,
  );
  console.log(
    `採用問題のラウンド数: min=${roundCounts[0]} p25=${exceedingQuantile(roundCounts, 0.25)} median=${exceedingQuantile(roundCounts, 0.5)} p75=${exceedingQuantile(roundCounts, 0.75)} max=${roundCounts.at(-1)}`,
  );
}

async function runMain(): Promise<void> {
  const jobCount = options.readPositiveInteger("jobs", 1);
  const records = await workers.runInProcesses(
    "analyzeTask",
    createTasks(),
    jobCount,
  );

  for (const difficulty of readDifficulties()) {
    printDifficultySummary(
      difficulty,
      records.filter((record) => record.difficulty === difficulty),
    );
  }
}
if (isWorkerProcess()) {
  await workers.serve();
} else {
  await runMain();
}
