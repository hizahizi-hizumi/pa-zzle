import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import {
  assessSkyscrapersDifficulty,
  SKYSCRAPERS_DIFFICULTY_MODEL_VERSION,
  type SkyscrapersDifficulty,
} from "@/games/skyscrapers/difficulty";
import type { SkyscrapersReadingFeatures } from "@/games/skyscrapers/problem/difficulty-analysis";
import {
  createSkyscrapersCandidateIdentity,
  generateSkyscrapersCandidate,
  type SkyscrapersCandidate,
} from "@/games/skyscrapers/problem/generation/candidate";
import {
  getSkyscrapersCityUseLimit,
  judgeSkyscrapersPoolCandidate,
  SKYSCRAPERS_NEAR_DIFFERENCE_LIMIT,
  type SkyscrapersPoolDecision,
} from "@/games/skyscrapers/problem/generation/pool-rules";
import { listSkyscrapersSolutions } from "@/games/skyscrapers/problem/generation/solver";
import {
  getCityKey,
  getCluesKey,
  measureClueDifference,
} from "@/games/skyscrapers/problem/generation/symmetry";
import {
  SKYSCRAPERS_GENERATOR_VERSION,
  type SkyscrapersProblemIdentity,
} from "@/games/skyscrapers/problem/problem";
import {
  listSkyscrapersPoolEntries,
  type SkyscrapersProblemPoolEntry,
  toSkyscrapersPoolIdentity,
} from "@/games/skyscrapers/problem/problem-pool";
import {
  canSelectSkyscrapersProblemById,
  selectSkyscrapersProblemForDifficulty,
} from "@/games/skyscrapers/problem-selection";
import { appendJsonLines, resumeJsonLines } from "../toolkit/jsonl";
import { readToolOptions } from "../toolkit/options";
import { formatPoolJson } from "../toolkit/pool-json";
import { nearestQuantile, sortAscending } from "../toolkit/statistics";
import { defineWorkers, isWorkerProcess } from "../toolkit/workers";

const defaultJobCount = 1;
const candidatesPerBatch = 128;
const levelIds = difficultyLevels.map(({ id }) => id);

const usage = `Usage: bun run --cwd problem-pools generate skyscrapers [options]

レベルごとに、盤面の大きさと外の数字を残す割合を巡回する候補を番号順に作り、そのレベルに分類され、問題集の規則
（同じ街・近い問題。レベルをまたぐ）に当たらず、大きさごとの件数が空いている候補を採る。
レベルの中は、大きさごとに番号順を保ち、件数の比で均等に混ぜる。

Options:
  --jobs <n>      候補を作る・問題を確かめる子プロセスの数。結果は数に依らない (default: ${defaultJobCount})
  --cache <file>  調べた候補の記録（1候補1行の JSON）。あれば読み、無い候補だけを調べて書き足すので、
                  途中で止めても同じコマンドで続きから作れる
  --out <file>    書き出す問題集 (default: 同梱の problem-pool.json)
  --verify        生成せず、同梱の問題集の全問を identity から作り直し、読むモデルを使わない別の探索で答えが1つか数え、
                  分類し直す。件数・並び・規則は、問題集の全問の組から数え直す`;

const options = readToolOptions(usage, {
  values: ["jobs", "cache", "out"],
  flags: ["verify"],
});

const defaultOutputPath = new URL(
  "../../frontend/src/games/skyscrapers/problem/problem-pool.json",
  import.meta.url,
);

/** 盤面の大きさごとの件数。 */
const levelQuotas = {
  "1": { 4: 100, 5: 400 },
  "2": { 5: 250, 6: 250 },
  "3": { 6: 500 },
  "4": { 6: 250, 7: 250 },
  "5": { 7: 500 },
} as const satisfies Record<SkyscrapersDifficulty, Record<number, number>>;

function listQuotas(level: SkyscrapersDifficulty): Map<number, number> {
  return new Map(
    Object.entries(levelQuotas[level]).map(([size, count]) => [
      Number(size),
      count,
    ]),
  );
}

/** 作り方か分類が変われば、古い記録を使わない。 */
const recordVersion = `${SKYSCRAPERS_GENERATOR_VERSION}/${SKYSCRAPERS_DIFFICULTY_MODEL_VERSION}`;

type CandidateRecord = {
  version: string;
  identity: SkyscrapersProblemIdentity;
  candidate: SkyscrapersCandidate | null;
  /** 分類されたレベル（`L1` など）か、外れた理由。 */
  outcome: string;
  features: SkyscrapersReadingFeatures | null;
  milliseconds: number;
};

function examineCandidate(
  identity: SkyscrapersProblemIdentity,
): CandidateRecord {
  const startedAt = performance.now();
  const candidate = generateSkyscrapersCandidate(identity);
  const assessment = candidate && assessSkyscrapersDifficulty(candidate.clues);
  const classified = assessment?.status === "classified" ? assessment : null;
  return {
    version: recordVersion,
    identity,
    candidate,
    outcome: classified
      ? `L${classified.difficulty}`
      : assessment && assessment.status !== "classified"
        ? assessment.reason
        : "no-city",
    features: classified?.features ?? null,
    milliseconds: performance.now() - startedAt,
  };
}

type EntryVerification = {
  level: SkyscrapersDifficulty;
  seed: string;
  problems: string[];
  candidate: SkyscrapersCandidate | null;
};

type PoolPosition = {
  level: SkyscrapersDifficulty;
  entry: SkyscrapersProblemPoolEntry;
};

function toEntry(
  { seed, conditions }: SkyscrapersProblemIdentity,
  clues: readonly number[],
  { stallCount, heavyStallCount, crossCheckCount }: SkyscrapersReadingFeatures,
): SkyscrapersProblemPoolEntry {
  return [
    Number(seed),
    conditions.readingWeightLimit,
    conditions.crossCheckRounds,
    Math.round(conditions.clueKeepRatio * 100),
    clues.join(""),
    stallCount - heavyStallCount - crossCheckCount,
    heavyStallCount,
    crossCheckCount,
  ];
}

function verifyEntry({ level, entry }: PoolPosition): EntryVerification {
  const problems: string[] = [];
  const identity = toSkyscrapersPoolIdentity(entry);
  const clues = Array.from(entry[4], Number);
  const planned = createSkyscrapersCandidateIdentity(
    level,
    entry[0] - Number(level) * 1_000_000,
  );
  if (createProblemId(planned) !== createProblemId(identity)) {
    problems.push("identity is not in the level's candidates");
  }
  const candidate = generateSkyscrapersCandidate(identity);
  if (candidate?.clues.join("") !== entry[4]) {
    problems.push("identity does not generate the same problem");
  }
  const solutions = listSkyscrapersSolutions(clues, 2);
  if (solutions.length !== 1) {
    problems.push(`${solutions.length} or more solutions`);
  }
  if (solutions[0]?.join("") !== candidate?.city.join("")) {
    problems.push("the solution is not the generated city");
  }
  const assessment = assessSkyscrapersDifficulty(clues);
  if (assessment.status !== "classified" || assessment.difficulty !== level) {
    problems.push(`assessed as ${JSON.stringify(assessment)}`);
  } else if (
    JSON.stringify(toEntry(identity, clues, assessment.features)) !==
    JSON.stringify(entry)
  ) {
    problems.push("workload differs");
  }
  return {
    level,
    seed: identity.seed,
    problems,
    candidate,
  };
}

const workers = defineWorkers(import.meta.url, {
  examineCandidate,
  verifyEntry,
});

function readRecords(path: string | undefined): Map<string, CandidateRecord> {
  const records =
    path === undefined ? [] : resumeJsonLines<CandidateRecord>(path);
  return new Map(
    records
      .filter(({ version }) => version === recordVersion)
      .map((record) => [record.identity.seed, record]),
  );
}

type AcceptedProblem = {
  identity: SkyscrapersProblemIdentity;
  candidate: SkyscrapersCandidate;
  features: SkyscrapersReadingFeatures;
};

type ExaminedCandidate = {
  record: CandidateRecord;
  decision: SkyscrapersPoolDecision | "other-level" | "size-full";
};

async function assembleLevel(
  level: SkyscrapersDifficulty,
  accepted: AcceptedProblem[],
  examine: (
    identities: readonly SkyscrapersProblemIdentity[],
  ) => Promise<CandidateRecord[]>,
): Promise<{ problems: AcceptedProblem[]; examined: ExaminedCandidate[] }> {
  const remaining = listQuotas(level);
  const problems: AcceptedProblem[] = [];
  const examined: ExaminedCandidate[] = [];

  function hasRoom({ conditions }: SkyscrapersProblemIdentity): boolean {
    return (remaining.get(conditions.size) ?? 0) > 0;
  }

  function decide(record: CandidateRecord): ExaminedCandidate["decision"] {
    const { identity, candidate, outcome, features } = record;
    if (!hasRoom(identity)) {
      return "size-full";
    }
    if (!candidate || !features || outcome !== `L${level}`) {
      return "other-level";
    }
    const decision = judgeSkyscrapersPoolCandidate(
      candidate,
      accepted.map((problem) => problem.candidate),
    );
    if (decision === "accept") {
      const problem = { identity, candidate, features };
      problems.push(problem);
      accepted.push(problem);
      const { size } = identity.conditions;
      remaining.set(size, remaining.get(size)! - 1);
    }
    return decision;
  }

  for (
    let first = 0;
    [...remaining.values()].some((count) => count > 0);
    first += candidatesPerBatch
  ) {
    const identities = Array.from({ length: candidatesPerBatch }, (_, order) =>
      createSkyscrapersCandidateIdentity(level, first + order),
    ).filter(hasRoom);
    for (const record of await examine(identities)) {
      examined.push({ record, decision: decide(record) });
    }
    console.error(
      `L${level} ${first + candidatesPerBatch} candidates, remaining ${JSON.stringify(Object.fromEntries(remaining))}`,
    );
  }
  return { problems, examined };
}

/** 大きさごとの順を保ち、件数の比で均等に混ぜる。 */
function interleaveBySize<Item>(
  items: readonly Item[],
  getSize: (item: Item) => number,
): Item[] {
  const groups = Map.groupBy(items, getSize);
  return [...groups]
    .flatMap(([size, group]) =>
      group.map((item, index) => ({
        item,
        size,
        position: (index + 0.5) / group.length,
      })),
    )
    .sort(
      (left, right) => left.position - right.position || left.size - right.size,
    )
    .map(({ item }) => item);
}

function formatPool(
  levels: Record<SkyscrapersDifficulty, readonly SkyscrapersProblemPoolEntry[]>,
): string {
  return formatPoolJson(
    {
      generatorVersion: SKYSCRAPERS_GENERATOR_VERSION,
      difficultyModelVersion: SKYSCRAPERS_DIFFICULTY_MODEL_VERSION,
    },
    levels,
  );
}

function pickPercentile(values: readonly number[], ratio: number): number {
  return nearestQuantile(sortAscending(values), ratio);
}

function printSupply(
  level: SkyscrapersDifficulty,
  examined: readonly ExaminedCandidate[],
): void {
  const considered = examined.filter(
    ({ decision }) => decision !== "size-full",
  );
  for (const [size, group] of Map.groupBy(
    considered,
    ({ record }) => record.identity.conditions.size,
  )) {
    const hits = group.filter(({ record }) => record.outcome === `L${level}`);
    const times = group.map(({ record }) => record.milliseconds);
    const keepRatios = Map.groupBy(
      group.filter(({ decision }) => decision === "accept"),
      ({ record }) => record.identity.conditions.clueKeepRatio,
    );
    console.log(
      `L${level} ${size}×${size}: 当たり ${hits.length} / ${group.length}（${(hits.length / group.length).toFixed(3)}）、1候補 p50 ${pickPercentile(times, 0.5).toFixed(0)} / p95 ${pickPercentile(times, 0.95).toFixed(0)} ms、計 ${(times.reduce((sum, time) => sum + time, 0) / 1000).toFixed(0)} 秒、採った ${[...keepRatios].map(([ratio, kept]) => `残す割合${ratio}: ${kept.length}`).join("・")}`,
    );
  }
  const reasons = Map.groupBy(considered, ({ record, decision }) =>
    decision === "other-level" ? record.outcome : decision,
  );
  console.log(
    `  ${[...reasons]
      .toSorted(([, left], [, right]) => right.length - left.length)
      .map(([reason, group]) => `${reason} ${group.length}`)
      .join("・")}`,
  );
}

async function generatePool(): Promise<void> {
  const jobCount = options.readPositiveInteger("jobs", defaultJobCount);
  const cachePath = options.read("cache");
  const records = readRecords(cachePath);

  async function examine(
    identities: readonly SkyscrapersProblemIdentity[],
  ): Promise<CandidateRecord[]> {
    const missing = identities.filter(({ seed }) => !records.has(seed));
    const added = await workers.runInProcesses(
      "examineCandidate",
      missing,
      jobCount,
    );
    for (const record of added) {
      records.set(record.identity.seed, record);
    }
    if (cachePath !== undefined && added.length > 0) {
      appendJsonLines(cachePath, added);
    }
    return identities.map(({ seed }) => records.get(seed)!);
  }

  const accepted: AcceptedProblem[] = [];
  const levels = {} as Record<
    SkyscrapersDifficulty,
    SkyscrapersProblemPoolEntry[]
  >;
  for (const level of levelIds) {
    const { problems, examined } = await assembleLevel(
      level,
      accepted,
      examine,
    );
    levels[level] = interleaveBySize(
      problems,
      ({ identity }) => identity.conditions.size,
    ).map(({ identity, candidate, features }) =>
      toEntry(identity, candidate.clues, features),
    );
    printSupply(level, examined);
  }
  writeFileSync(options.read("out") ?? defaultOutputPath, formatPool(levels));
}

function verifyLevelLayout(level: SkyscrapersDifficulty): string[] {
  const problems: string[] = [];
  const identities = listSkyscrapersPoolEntries(level).map(
    toSkyscrapersPoolIdentity,
  );
  const bySize = Map.groupBy(identities, ({ conditions }) => conditions.size);
  const quotas = listQuotas(level);
  for (const [size, count] of quotas) {
    const seeds = (bySize.get(size as 4 | 5 | 6 | 7) ?? []).map(({ seed }) =>
      Number(seed),
    );
    if (seeds.length !== count) {
      problems.push(`L${level} ${size}×${size}: ${seeds.length} problems`);
    }
    if (seeds.some((seed, index) => index > 0 && seed <= seeds[index - 1]!)) {
      problems.push(`L${level} ${size}×${size}: not in candidate order`);
    }
  }
  const total = [...quotas.values()].reduce((sum, count) => sum + count, 0);
  if (identities.length !== total) {
    problems.push(`L${level}: ${identities.length} problems`);
  }
  const reordered = interleaveBySize(
    identities,
    ({ conditions }) => conditions.size,
  );
  if (reordered.some((identity, index) => identity !== identities[index])) {
    problems.push(`L${level}: sizes are not interleaved`);
  }
  for (const identity of identities) {
    if (!canSelectSkyscrapersProblemById(level, createProblemId(identity))) {
      problems.push(`${identity.seed}: cannot be selected by problem ID`);
    }
  }
  return problems;
}

/** 採るときの規則の関数を通さず、問題集の全問の組から数える。 */
function verifyPairs(verifications: readonly EntryVerification[]): string[] {
  const candidates = verifications.flatMap(({ seed, candidate }) =>
    candidate ? [{ seed, ...candidate }] : [],
  );
  const reusedCities = [
    ...Map.groupBy(candidates, ({ city }) => getCityKey(city)).values(),
  ]
    .filter(
      (group) =>
        group.length >
        getSkyscrapersCityUseLimit(Math.sqrt(group[0]!.city.length)),
    )
    .map((group) => `same city: ${group.map(({ seed }) => seed).join(" / ")}`);
  const repeated = [
    ...Map.groupBy(candidates, ({ clues }) => getCluesKey(clues)).values(),
  ]
    .filter((group) => group.length > 1)
    .map(
      (group) => `same problem: ${group.map(({ seed }) => seed).join(" / ")}`,
    );
  const near = candidates.flatMap((candidate, index) =>
    candidates
      .slice(index + 1)
      .filter(
        ({ clues }) =>
          clues.length === candidate.clues.length &&
          measureClueDifference(candidate.clues, clues) <=
            SKYSCRAPERS_NEAR_DIFFERENCE_LIMIT,
      )
      .map(({ seed }) => `near: ${candidate.seed} / ${seed}`),
  );
  return [...reusedCities, ...repeated, ...near];
}

function measureSelection(): number[] {
  return Array.from({ length: 1000 }, (_, index) => {
    const startedAt = performance.now();
    selectSkyscrapersProblemForDifficulty(
      levelIds[index % levelIds.length]!,
      `timing-${index}`,
    );
    return performance.now() - startedAt;
  });
}

async function verifyPool(): Promise<void> {
  const startedAt = performance.now();
  const positions = levelIds.flatMap((level) =>
    listSkyscrapersPoolEntries(level).map((entry) => ({ level, entry })),
  );
  const verifications = await workers.runInProcesses(
    "verifyEntry",
    positions,
    options.readPositiveInteger("jobs", defaultJobCount),
  );
  const mismatches = [
    ...verifications.flatMap(({ level, seed, problems }) =>
      problems.map((problem) => `L${level} ${seed}: ${problem}`),
    ),
    ...levelIds.flatMap(verifyLevelLayout),
    ...verifyPairs(verifications),
  ];
  for (const mismatch of mismatches) {
    console.error(mismatch);
  }
  const json = readFileSync(defaultOutputPath);
  const selection = measureSelection();
  console.log(
    [
      `${verifications.length} 問を確かめた。不一致 ${mismatches.length} 件`,
      `壁時計 ${((performance.now() - startedAt) / 1000).toFixed(0)} 秒、JSON ${json.length} B（gzip ${gzipSync(json, { level: 9 }).length} B）`,
      `選んで復元する時間 平均 ${(selection.reduce((sum, time) => sum + time, 0) / selection.length).toFixed(3)} / p99 ${pickPercentile(selection, 0.99).toFixed(3)} ms`,
    ].join("\n"),
  );
  process.exitCode = mismatches.length === 0 ? 0 : 1;
}
if (isWorkerProcess()) {
  await workers.serve();
} else if (options.has("verify")) {
  await verifyPool();
} else {
  await generatePool();
}
