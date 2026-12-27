import { writeFileSync } from "node:fs";
import { difficultyLevels } from "@/games/difficulty";
import { createProblemSeededRandom } from "@/games/problem-seed";
import {
  assessWaterSortDifficulty,
  type WaterSortDifficulty,
  waterSortDifficultyCriteria,
} from "@/games/water-sort/difficulty";
import {
  generateWaterSortProblem,
  restoreWaterSortProblem,
  WaterSortGenerationExhaustedError,
} from "@/games/water-sort/problem/generator";
import { analyzeWaterSortNaturalPlay } from "@/games/water-sort/problem/natural-play";
import {
  WATER_SORT_GENERATOR_VERSION,
  type WaterSortProblem,
} from "@/games/water-sort/problem/problem";
import {
  decodeWaterSortPoolEntry,
  listWaterSortPoolEntries,
  type WaterSortProblemPoolEntry,
} from "@/games/water-sort/problem/problem-pool";
import { createWaterSortStateKey } from "@/games/water-sort/puzzle/state";
import { readToolOptions } from "../toolkit/options";
import { formatPoolJson } from "../toolkit/pool-json";
import { defineWorkers, isWorkerProcess } from "../toolkit/workers";

const usage = `Usage: bun run --cwd problem-pools generate water-sort [options]

色の数と空のびんの数の組ごとに候補を番号の順に作り、組が受け持つレベルの問題がそろうまで増やして問題集を書く。

Options:
  --per-level <n>  レベルごとの問題数 (default: 1000)
  --jobs <n>       並列ワーカー数 (default: 4)
  --batch <n>      1つのワーカーに渡す候補数 (default: 20)
  --budget <n>     組ごとに調べる候補数の上限 (default: 3000)
  --verify         生成せず、同梱の問題集の全問を seed から作り直し、最短手数・行き詰まる割合・レベルを求め直して、
                   問題集と合うかを確かめる。同じ盤面の問題が2つ無いことも確かめる`;

const options = readToolOptions(usage, {
  values: ["per-level", "jobs", "batch", "budget"],
  flags: ["verify"],
});

const outputPath = new URL(
  "../../frontend/src/games/water-sort/problem/problem-pool.json",
  import.meta.url,
);
const naturalPlayTrialCount = 60;
const maximumGenerationAttempts = 30;
const maximumExpandedStates = 100_000;

type Profile = { colorCount: number; emptyBottleCount: number };
type Candidate = { index: number; entry: WaterSortProblemPoolEntry | null };

function profileKey({ colorCount, emptyBottleCount }: Profile): string {
  return `${colorCount}-${emptyBottleCount}`;
}

/** 素朴な解き方が行き詰まる割合。問題集には小数第3位までを持つ。 */
function measureStuckRate(
  seed: string,
  { initialState }: WaterSortProblem,
): number {
  const { stuckRate } = analyzeWaterSortNaturalPlay(initialState, {
    trialCount: naturalPlayTrialCount,
    random: createProblemSeededRandom(`natural-play:${seed}`),
  });
  return Math.round(stuckRate * 1000) / 1000;
}

function createCandidate(profile: Profile, index: number): Candidate {
  const seed = `ws${profileKey(profile)}-${index}`;
  try {
    const problem = generateWaterSortProblem({
      seed,
      ...profile,
      maximumAttempts: maximumGenerationAttempts,
      solverOptions: { maxExpandedStates: maximumExpandedStates },
    });
    return {
      index,
      entry: [
        seed,
        profile.colorCount,
        profile.emptyBottleCount,
        problem.identity.generationAttempt,
        problem.optimalMoveCount,
        measureStuckRate(seed, problem.problem),
      ],
    };
  } catch (error) {
    if (error instanceof WaterSortGenerationExhaustedError) {
      return { index, entry: null };
    }
    throw error;
  }
}

function createCandidates({
  profile,
  start,
  count,
}: {
  profile: Profile;
  start: number;
  count: number;
}): Candidate[] {
  return Array.from({ length: count }, (_, offset) =>
    createCandidate(profile, start + offset),
  );
}

function listProfiles(): Profile[] {
  const profiles = new Map<string, Profile>();
  for (const { id } of difficultyLevels) {
    for (const profile of waterSortDifficultyCriteria[id].generationProfiles) {
      profiles.set(profileKey(profile), profile);
    }
  }
  return [...profiles.values()];
}

function levelOf(entry: WaterSortProblemPoolEntry): WaterSortDifficulty | null {
  const [, colorCount, emptyBottleCount, , , stuckRate] = entry;
  const assessment = assessWaterSortDifficulty({
    conditions: { colorCount, emptyBottleCount },
    stuckRate,
  });
  return assessment.status === "classified" ? assessment.difficulty : null;
}

type VerifiedEntry = { stateKey: string; mismatches: string[] };

function verifyEntry({
  difficulty,
  entry,
}: {
  difficulty: WaterSortDifficulty;
  entry: WaterSortProblemPoolEntry;
}): VerifiedEntry {
  const [seed] = entry;
  const recorded = decodeWaterSortPoolEntry(entry);
  const { problem, optimalMoveCount } = restoreWaterSortProblem(
    recorded.identity,
  );
  const stuckRate = measureStuckRate(seed, problem);
  const assessment = assessWaterSortDifficulty({
    conditions: recorded.identity.conditions,
    stuckRate,
  });
  return {
    stateKey: createWaterSortStateKey(problem.initialState),
    mismatches: [
      ...(optimalMoveCount === recorded.optimalMoveCount
        ? []
        : [
            `L${difficulty} ${seed}: 最短手数 ${optimalMoveCount}（問題集は ${recorded.optimalMoveCount}）`,
          ]),
      ...(stuckRate === recorded.stuckRate
        ? []
        : [
            `L${difficulty} ${seed}: 行き詰まる割合 ${stuckRate}（問題集は ${recorded.stuckRate}）`,
          ]),
      ...(assessment.status === "classified" &&
      assessment.difficulty === difficulty
        ? []
        : [`L${difficulty} ${seed}: レベル ${JSON.stringify(assessment)}`]),
    ],
  };
}

const workers = defineWorkers(import.meta.url, {
  createCandidates,
  verifyEntry,
});

async function verifyPool(): Promise<void> {
  const startedAt = performance.now();
  const jobs = options.readPositiveInteger("jobs", 4);
  const entries = difficultyLevels.flatMap(({ id }) =>
    listWaterSortPoolEntries(id).map((entry) => ({ difficulty: id, entry })),
  );
  const verified = await workers.runInProcesses("verifyEntry", entries, jobs);
  const distinctCount = new Set(verified.map(({ stateKey }) => stateKey)).size;
  const failures = [
    ...verified.flatMap(({ mismatches }) => mismatches),
    ...(distinctCount === entries.length
      ? []
      : [`同じ盤面の問題 ${entries.length - distinctCount}`]),
  ];
  console.log(
    `確かめた問題 ${entries.length}、${((performance.now() - startedAt) / 1000).toFixed(1)}秒`,
  );
  if (failures.length > 0) {
    console.error(`不一致 ${failures.length}\n${failures.join("\n")}`);
    process.exit(1);
  }
  console.log("不一致 0");
}

async function generatePool() {
  const perLevel = options.readPositiveInteger("per-level", 1000);
  const jobs = options.readPositiveInteger("jobs", 4);
  const batchSize = options.readPositiveInteger("batch", 20);
  const budget = options.readPositiveInteger("budget", 3000);
  const profiles = listProfiles();
  const results = new Map(
    profiles.map((profile) => [
      profileKey(profile),
      new Map<number, Candidate>(),
    ]),
  );
  const nextIndexes = new Map(
    profiles.map((profile) => [profileKey(profile), 0]),
  );
  function shareOf(level: WaterSortDifficulty) {
    return Math.ceil(
      perLevel / waterSortDifficultyCriteria[level].generationProfiles.length,
    );
  }
  function levelsOf(profile: Profile) {
    return difficultyLevels
      .map(({ id }) => id)
      .filter((id) =>
        waterSortDifficultyCriteria[id].generationProfiles.some(
          (candidate) => profileKey(candidate) === profileKey(profile),
        ),
      );
  }

  function takeUsablePrefix(profile: Profile): Candidate[] | null {
    const generated = results.get(profileKey(profile))!;
    const levels = levelsOf(profile);
    const counts = new Map(levels.map((level) => [level, 0]));
    const prefix: Candidate[] = [];
    for (let index = 0; index < budget; index += 1) {
      if (levels.every((level) => counts.get(level)! >= shareOf(level))) {
        return prefix;
      }
      const candidate = generated.get(index);
      if (!candidate) {
        return null;
      }
      prefix.push(candidate);
      const level = candidate.entry ? levelOf(candidate.entry) : null;
      if (level && counts.has(level)) {
        counts.set(level, counts.get(level)! + 1);
      }
    }
    return prefix;
  }

  async function runJob() {
    for (;;) {
      const profile = profiles
        .filter(
          (candidate) =>
            takeUsablePrefix(candidate) === null &&
            nextIndexes.get(profileKey(candidate))! < budget,
        )
        .sort(
          (left, right) =>
            nextIndexes.get(profileKey(left))! -
            nextIndexes.get(profileKey(right))!,
        )[0];
      if (!profile) {
        return;
      }

      const key = profileKey(profile);
      const start = nextIndexes.get(key)!;
      const count = Math.min(batchSize, budget - start);
      nextIndexes.set(key, start + count);
      for (const candidate of await workers.run("createCandidates", {
        profile,
        start,
        count,
      })) {
        results.get(key)!.set(candidate.index, candidate);
      }
      console.error(
        profiles
          .map(
            (candidate) =>
              `${profileKey(candidate)}:${results.get(profileKey(candidate))!.size}`,
          )
          .join(" "),
      );
    }
  }

  await Promise.all(Array.from({ length: jobs }, runJob));

  const candidates = new Map(
    profiles.map((profile) => [
      profileKey(profile),
      takeUsablePrefix(profile) ?? [],
    ]),
  );

  const levels: Record<WaterSortDifficulty, WaterSortProblemPoolEntry[]> =
    Object.fromEntries(
      difficultyLevels.map(({ id }) => {
        const perProfile = waterSortDifficultyCriteria[
          id
        ].generationProfiles.map((profile) =>
          candidates
            .get(profileKey(profile))!
            .flatMap(({ entry }) =>
              entry && levelOf(entry) === id ? [entry] : [],
            ),
        );
        const selected: WaterSortProblemPoolEntry[] = [];
        for (let round = 0; selected.length < perLevel; round += 1) {
          const roundEntries = perProfile
            .map((entries) => entries[round])
            .filter((entry) => entry !== undefined);
          if (roundEntries.length === 0) {
            throw new Error(
              `Only ${selected.length} level ${id} problems were generated`,
            );
          }
          selected.push(...roundEntries.slice(0, perLevel - selected.length));
        }
        return [id, selected];
      }),
    ) as Record<WaterSortDifficulty, WaterSortProblemPoolEntry[]>;

  writeFileSync(
    outputPath,
    formatPoolJson({ generatorVersion: WATER_SORT_GENERATOR_VERSION }, levels),
  );

  for (const { id } of difficultyLevels) {
    const counts = new Map<string, number>();
    for (const [, colorCount, emptyBottleCount] of levels[id]) {
      const key = `${colorCount}色/空${emptyBottleCount}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    console.error(
      `level ${id}: ${[...counts].map(([key, count]) => `${key}=${count}`).join(" ")}`,
    );
  }
}
if (isWorkerProcess()) {
  await workers.serve();
} else if (options.has("verify")) {
  await verifyPool();
} else {
  await generatePool();
}
