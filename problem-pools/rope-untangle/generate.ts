import { mkdirSync, writeFileSync } from "node:fs";
import { createProblemId } from "@pa-zzle/shared/problem-id";

import { type DifficultyLevel, difficultyLevels } from "@/games/difficulty";
import {
  assessRopeUntangleDifficulty,
  listRopeUntangleGenerationConditions,
  type RopeUntangleDifficultyAssessment,
} from "@/games/rope-untangle/difficulty";
import { analyzeRopeUntangleDifficulty } from "@/games/rope-untangle/problem/difficulty-analysis";
import { hasDistinctCrossings } from "@/games/rope-untangle/problem/generation/crossing-visibility";
import { ropeSearchCeilings } from "@/games/rope-untangle/problem/generation/rope-solvers";
import {
  createRopeUntangleCandidateSeed,
  generateRopeUntangleCandidate,
} from "@/games/rope-untangle/problem/generator";
import {
  ROPE_UNTANGLE_GENERATOR_VERSION,
  type RopeUntangleGenerationConditions,
} from "@/games/rope-untangle/problem/problem";
import {
  listRopeUntanglePoolEntries,
  type RopeUntangleProblemPoolEntry,
  toRopeUntanglePooledProblem,
} from "@/games/rope-untangle/problem/problem-pool";
import {
  formatRopeUntangleArrangement,
  parseRopeUntangleArrangement,
  type RopeUntangleArrangement,
} from "@/games/rope-untangle/puzzle/board-notation";
import { doRopesCross } from "@/games/rope-untangle/puzzle/rules";
import { countOccurrences } from "../toolkit/counts";
import {
  appendJsonLines,
  resumeJsonLines,
  takeContiguous,
} from "../toolkit/jsonl";
import { readToolOptions } from "../toolkit/options";
import { formatPoolJson } from "../toolkit/pool-json";
import { lowerQuantile, sortAscending } from "../toolkit/statistics";
import { defineWorkers, drainQueue, isWorkerProcess } from "../toolkit/workers";
import { measureIndependently } from "./independent-solver";
import {
  arrangeRopeUntanglePool,
  listNearProblemKeys,
  listRingTurns,
  listSimilarPositions,
} from "./pool-arrangement";

const defaultPerLevel = 500;
/** 1つの作る条件で調べる候補の上限。要る見込み（最も多いレベル5の穴15）の2倍ほど。 */
const candidateLimit = 160_000;

const usage = `Usage: bun run --cwd problem-pools generate rope-untangle [options]

レベルと、盤の大きさ・動かせない端の数の組（作る条件）ごとに、候補を番号の順に作って分析・分類し、同じ数を番号の順に採る。
始めの盤で上下を見分けられない重なりがある候補と、先に採った問題とロープ1本以内しか違わない候補は飛ばす。
作る条件を順に回し、似た問題が続かないように並べる。

Options:
  --per-level <n>    レベルごとの問題数 (default: ${defaultPerLevel})
  --jobs <n>         並列ワーカー数 (default: 3)
  --block <n>        1つのワーカーに渡す候補数 (default: 200)
  --cache-dir <d>    調べた候補を作る条件ごとに <d> へ追記し、あれば読んで続きから作る
  --deadline <s>     この秒数を過ぎたら新しい候補を流さず、調べた分を残して終える（終わっていなければ終了コード 3）
  --verify           生成せず、同梱の問題集の全問を、生成とは別の解き方で解き直し、特徴・分類・見分けやすさ・似た問題・並びを確かめる`;

const options = readToolOptions(usage, {
  values: ["per-level", "jobs", "block", "deadline", "cache-dir"],
  flags: ["verify"],
});

const outputPath = new URL(
  "../../frontend/src/games/rope-untangle/problem/problem-pool.json",
  import.meta.url,
);

/** 1つの作る条件の候補だけを、番号の順に調べる流れ。 */
type Stream = {
  difficulty: DifficultyLevel;
  conditions: RopeUntangleGenerationConditions;
  conditionIndex: number;
  conditionCount: number;
};

const streams: readonly Stream[] = difficultyLevels.flatMap(({ id }) =>
  listRopeUntangleGenerationConditions(id).map(
    (conditions, conditionIndex, { length }) => ({
      difficulty: id,
      conditions,
      conditionIndex,
      conditionCount: length,
    }),
  ),
);

function describeConditions({
  holeCount,
  ropeCount,
  pinnedEndCount,
}: RopeUntangleGenerationConditions): string {
  return `穴${holeCount}・ロープ${ropeCount}・動かせない端${pinnedEndCount}`;
}

function describeStream({ difficulty, conditions }: Stream): string {
  return `L${difficulty} ${describeConditions(conditions)}`;
}

/** 穴10は、条件に合う問題が少なく、ほかの大きさと同じ数を採れない。 */
const scarceQuota = { holeCount: 10, perLevelShare: 12 / 500 } as const;

/** レベルの中の作る条件に、同じ数ずつ配る。割り切れない分は、始めの条件から1問ずつ足す。 */
function shareQuotas(difficulty: DifficultyLevel, perLevel: number): number[] {
  const conditions = listRopeUntangleGenerationConditions(difficulty);
  const scarceCount = Math.round(perLevel * scarceQuota.perLevelShare);
  const ample = conditions.filter(
    ({ holeCount }) => holeCount !== scarceQuota.holeCount,
  );
  const rest = perLevel - (conditions.length - ample.length) * scarceCount;
  return conditions.map((condition) => {
    const order = ample.indexOf(condition);
    return order < 0
      ? scarceCount
      : Math.floor(rest / ample.length) + (order < rest % ample.length ? 1 : 0);
  });
}

/** 調べた候補。`index` は流れの中の番号。`encodedArrangement` は、流れのレベルに分類され、重なりを見分けられる候補だけに持つ。 */
type Candidate = {
  index: number;
  milliseconds: number;
  outcome: string;
  encodedArrangement?: string;
};

function describeAssessment(
  assessment: RopeUntangleDifficultyAssessment,
): string {
  switch (assessment.status) {
    case "classified":
      return `level-${assessment.difficulty}`;
    case "out-of-range":
      return assessment.reason;
    default:
      return assessment.status;
  }
}

function evaluateCandidate(
  { difficulty, conditions, conditionIndex, conditionCount }: Stream,
  index: number,
): Candidate {
  const startedAt = performance.now();
  const problem = generateRopeUntangleCandidate(
    createRopeUntangleCandidateSeed(
      difficulty,
      index * conditionCount + conditionIndex,
    ),
    conditions,
  );
  const arrangement = { board: problem.board, ropes: problem.initialRopes };
  // 見分けやすさは、難易度の分析よりずっと速く確かめられる。
  const outcome = hasDistinctCrossings(arrangement)
    ? describeAssessment(
        assessRopeUntangleDifficulty(analyzeRopeUntangleDifficulty(problem)),
      )
    : "indistinct";
  return {
    index,
    milliseconds: performance.now() - startedAt,
    outcome,
    ...(outcome === `level-${difficulty}` && {
      encodedArrangement: formatRopeUntangleArrangement(arrangement),
    }),
  };
}

type Batch = { streamIndex: number; start: number; count: number };

function evaluateRange({ streamIndex, start, count }: Batch): Candidate[] {
  return Array.from({ length: count }, (_, offset) =>
    evaluateCandidate(streams[streamIndex]!, start + offset),
  );
}

function getCachePath(
  cacheDirectory: string,
  { difficulty, conditions: { holeCount, ropeCount, pinnedEndCount } }: Stream,
): string {
  return `${cacheDirectory}/level-${difficulty}-${holeCount}-${ropeCount}-${pinnedEndCount}.jsonl`;
}

type ChosenProblem = {
  encodedArrangement: string;
  arrangement: RopeUntangleArrangement;
};

type StreamSelection = {
  quota: number;
  chosen: ChosenProblem[];
  scannedCount: number;
  nearlySameCount: number;
};

const nearKeysByArrangement = new Map<string, string[]>();

function getNearKeys(encodedArrangement: string): string[] {
  const keys =
    nearKeysByArrangement.get(encodedArrangement) ??
    listNearProblemKeys(parseRopeUntangleArrangement(encodedArrangement));
  nearKeysByArrangement.set(encodedArrangement, keys);
  return keys;
}

/** 似た問題は、レベルと作る条件をまたいで、先に採ったほうを残す。 */
function selectProblems(
  candidatesByStream: readonly (readonly Candidate[])[],
  perLevel: number,
): StreamSelection[] {
  const usedKeys = new Set<string>();
  return streams.map(({ difficulty, conditionIndex }, streamIndex) => {
    const quota = shareQuotas(difficulty, perLevel)[conditionIndex]!;
    const chosen: ChosenProblem[] = [];
    let scannedCount = 0;
    let nearlySameCount = 0;
    for (const { encodedArrangement } of candidatesByStream[streamIndex]!) {
      if (chosen.length >= quota) {
        break;
      }
      scannedCount += 1;
      if (encodedArrangement === undefined) {
        continue;
      }
      const keys = getNearKeys(encodedArrangement);
      if (keys.some((key) => usedKeys.has(key))) {
        nearlySameCount += 1;
        continue;
      }
      for (const key of keys) {
        usedKeys.add(key);
      }
      chosen.push({
        encodedArrangement,
        arrangement: parseRopeUntangleArrangement(encodedArrangement),
      });
    }
    return { quota, chosen, scannedCount, nearlySameCount };
  });
}

function analyzeArrangement(encodedArrangement: string) {
  const { board, ropes } = parseRopeUntangleArrangement(encodedArrangement);
  const analysis = analyzeRopeUntangleDifficulty({
    board,
    initialRopes: ropes,
  });
  if (analysis.status !== "analyzed") {
    throw new Error(`${encodedArrangement}: ${analysis.status}`);
  }
  return analysis;
}

function toPoolEntry(encodedArrangement: string): RopeUntangleProblemPoolEntry {
  const { minimumMoveCount, lookaheadMoveCounts, setAsideMoveCounts } =
    analyzeArrangement(encodedArrangement).features;
  return [
    encodedArrangement,
    minimumMoveCount,
    lookaheadMoveCounts.byCrossings,
    setAsideMoveCounts.byCrossings,
  ];
}

function planBatches(
  candidatesByStream: readonly (readonly Candidate[])[],
  selections: readonly StreamSelection[],
  block: number,
  jobs: number,
): Batch[] {
  return streams.flatMap((stream, streamIndex) => {
    const { quota, chosen } = selections[streamIndex]!;
    const { length: checkedCount } = candidatesByStream[streamIndex]!;
    const neededCount = quota - chosen.length;
    if (neededCount <= 0) {
      return [];
    }
    if (checkedCount >= candidateLimit) {
      throw new Error(
        `${describeStream(stream)}: 候補 ${candidateLimit} 個では足りない`,
      );
    }
    const rate = Math.max(chosen.length, 1) / Math.max(checkedCount, 1);
    const count = Math.min(
      Math.max(Math.ceil((neededCount / rate) * 1.05), block),
      block * jobs * 4,
      candidateLimit - checkedCount,
    );
    return Array.from({ length: Math.ceil(count / block) }, (_, batch) => ({
      streamIndex,
      start: checkedCount + batch * block,
      count: block,
    }));
  });
}

async function generatePool(): Promise<void> {
  const perLevel = options.readPositiveInteger("per-level", defaultPerLevel);
  const jobs = options.readPositiveInteger("jobs", 3);
  const block = options.readPositiveInteger("block", 200);
  const startedAt = performance.now();
  const deadline = options.has("deadline")
    ? startedAt + options.readPositiveInteger("deadline", 1) * 1000
    : Number.POSITIVE_INFINITY;
  const cacheDirectory = options.read("cache-dir");
  if (cacheDirectory !== undefined) {
    mkdirSync(cacheDirectory, { recursive: true });
  }
  const candidatesByStream = streams.map((stream) =>
    cacheDirectory === undefined
      ? []
      : takeContiguous(
          resumeJsonLines<Candidate>(getCachePath(cacheDirectory, stream)),
          ({ index }) => index,
        ),
  );

  let selections = selectProblems(candidatesByStream, perLevel);
  let batches = planBatches(candidatesByStream, selections, block, jobs);
  while (batches.length > 0) {
    if (performance.now() > deadline) {
      console.log("期限を過ぎたので止める");
      process.exit(3);
    }
    await drainQueue(
      batches,
      jobs,
      async (batch) => {
        const candidates = await workers.run("evaluateRange", batch);
        candidatesByStream[batch.streamIndex]!.push(...candidates);
        if (cacheDirectory !== undefined) {
          appendJsonLines(
            getCachePath(cacheDirectory, streams[batch.streamIndex]!),
            candidates,
          );
        }
      },
      deadline,
    );
    candidatesByStream.forEach((candidates, streamIndex) => {
      candidatesByStream[streamIndex] = takeContiguous(
        candidates,
        ({ index }) => index,
      );
    });
    selections = selectProblems(candidatesByStream, perLevel);
    batches = planBatches(candidatesByStream, selections, block, jobs);
    const remaining = streams.flatMap((stream, streamIndex) => {
      const { quota, chosen } = selections[streamIndex]!;
      return chosen.length < quota
        ? [`${describeStream(stream)} ${chosen.length}/${quota}`]
        : [];
    });
    console.log(
      `${((performance.now() - startedAt) / 1000).toFixed(0)}秒: 残り ${remaining.join("、") || "なし"}`,
    );
  }

  const levels = Object.fromEntries(
    difficultyLevels.map(({ id }) => [
      id,
      arrangeRopeUntanglePool(
        streams.flatMap(({ difficulty }, streamIndex) =>
          difficulty === id ? [selections[streamIndex]!.chosen] : [],
        ),
      ).map(({ encodedArrangement }) => toPoolEntry(encodedArrangement)),
    ]),
  ) as Record<DifficultyLevel, RopeUntangleProblemPoolEntry[]>;
  writeFileSync(
    outputPath,
    formatPoolJson(
      { generatorVersion: ROPE_UNTANGLE_GENERATOR_VERSION },
      levels,
    ),
  );
  printYields(candidatesByStream, selections);
}

function printYields(
  candidatesByStream: readonly (readonly Candidate[])[],
  selections: readonly StreamSelection[],
): void {
  console.log("\n## 収率（採り終えた候補まで）");
  console.log(
    "| 作る条件 | 採った | 見た候補 | 割合 | 似た問題で飛ばした | CPU 秒 | 1候補 p50 / p95 / 最大 ms | 内訳 |",
  );
  console.log("|---|---|---|---|---|---|---|---|");
  streams.forEach((stream, streamIndex) => {
    const { chosen, scannedCount, nearlySameCount } = selections[streamIndex]!;
    const scanned = candidatesByStream[streamIndex]!.slice(0, scannedCount);
    const milliseconds = sortAscending(
      scanned.map((candidate) => candidate.milliseconds),
    );
    const seconds = milliseconds.reduce((sum, value) => sum + value, 0) / 1000;
    console.log(
      `| ${describeStream(stream)} | ${chosen.length} | ${scannedCount} | ${((chosen.length / scannedCount) * 100).toFixed(2)}% | ${nearlySameCount} | ${seconds.toFixed(0)} | ${[0.5, 0.95, 1].map((ratio) => lowerQuantile(milliseconds, ratio).toFixed(1)).join(" / ")} | ${countOccurrences(
        scanned.map(({ outcome }) => outcome),
      )
        .map(([outcome, count]) => `${outcome} ${count}`)
        .join("、")} |`,
    );
  });
}

type PooledEntry = {
  difficulty: DifficultyLevel;
  entry: RopeUntangleProblemPoolEntry;
};

/** 1問だけを見て分かる誤り。解き直しは、生成とは別の解き方で行う。 */
function listEntryFailures({ difficulty, entry }: PooledEntry): string[] {
  const [
    encodedArrangement,
    minimumMoveCount,
    lookaheadMoveCount,
    setAsideMoveCount,
  ] = entry;
  const arrangement = parseRopeUntangleArrangement(encodedArrangement);
  const analysis = analyzeArrangement(encodedArrangement);
  const assessment = assessRopeUntangleDifficulty(analysis);
  const { features } = analysis;
  const measured = measureIndependently(arrangement, minimumMoveCount);
  const checks = [
    [
      "分類がレベルと違う",
      assessment.status === "classified" &&
        assessment.difficulty === difficulty,
    ],
    [
      "別の解き方で、書いてある手数が最短にならない",
      measured.minimumMoveCount === minimumMoveCount &&
        features.minimumMoveCount === minimumMoveCount,
    ],
    [
      "別の解き方で、先読みの手数かどける手の回数が違う",
      measured.lookaheadByObstruction === features.lookaheadByObstruction &&
        (["byCrossings", "byCrossingsAndRopes"] as const).every(
          (progress) =>
            measured.lookaheadMoveCounts[progress] ===
              features.lookaheadMoveCounts[progress] &&
            Math.min(
              measured.setAsideMoveCounts[progress],
              ropeSearchCeilings.setAsideMoveCount,
            ) === features.setAsideMoveCounts[progress],
        ),
    ],
    [
      "別の解き方で、外す手だけで解けるかが違う",
      measured.solvedByFreeing === features.solvedByFreeing &&
        measured.solvedByAnyFreeingOrder === features.solvedByAnyFreeingOrder,
    ],
    [
      "別の解き方で、2手先までを試す人が解く確率が違う",
      features.twoMoveTrialSolvedShare === null ||
        Math.abs(
          measured.measureTwoMoveTrialSolvedShare() -
            features.twoMoveTrialSolvedShare,
        ) < 1e-9,
    ],
    [
      "書いてある読みの量が、測り直した値と違う",
      features.lookaheadMoveCounts.byCrossings === lookaheadMoveCount &&
        features.setAsideMoveCounts.byCrossings === setAsideMoveCount,
    ],
    ["上下を見分けられない重なりがある", hasDistinctCrossings(arrangement)],
  ] as const;
  return checks.flatMap(([message, passes]) =>
    passes ? [] : [`L${difficulty} ${encodedArrangement}: ${message}`],
  );
}

/**
 * 採るときに使う鍵に頼らず、2問を直に重ねて比べる。回転と裏返しのどれかで、1本を除くすべてのロープが、
 * 位置・重なりの上下・動かせない端までそろえば `true`。
 */
function differsByOneRopeAtMost(
  first: RopeUntangleArrangement,
  second: RopeUntangleArrangement,
): boolean {
  const { holeCount, pinnedHoles } = first.board;
  const partners = new Map(
    first.ropes.flatMap(({ holes: [from, to] }, layer) => [
      [from, { to, layer }] as const,
      [to, { to: from, layer }] as const,
    ]),
  );
  return listRingTurns(holeCount).some((turn) => {
    const shared = second.ropes.flatMap((rope, layer) => {
      const [from, to] = rope.holes;
      const partner = partners.get(turn(from));
      return partner?.to === turn(to)
        ? [{ rope, layer, firstLayer: partner.layer }]
        : [];
    });
    return (
      shared.length >= first.ropes.length - 1 &&
      shared.every(({ rope }) =>
        rope.holes.every(
          (hole) =>
            second.board.pinnedHoles.includes(hole) ===
            pinnedHoles.includes(turn(hole)),
        ),
      ) &&
      shared.every((one) =>
        shared.every(
          (other) =>
            one.layer >= other.layer ||
            !doRopesCross(one.rope, other.rope) ||
            one.firstLayer < other.firstLayer,
        ),
      )
    );
  });
}

type Comparison = { part: number; partCount: number };

function listPooledEntries(): PooledEntry[] {
  return difficultyLevels.flatMap(({ id }) =>
    listRopeUntanglePoolEntries(id).map((entry) => ({ difficulty: id, entry })),
  );
}

function listNearPairs({ part, partCount }: Comparison): string[] {
  const problems = listPooledEntries().map(({ entry }) => ({
    text: entry[0],
    arrangement: parseRopeUntangleArrangement(entry[0]),
  }));
  return problems.flatMap((problem, index) =>
    index % partCount !== part
      ? []
      : problems
          .slice(index + 1)
          .filter(
            ({ arrangement }) =>
              arrangement.board.holeCount ===
                problem.arrangement.board.holeCount &&
              differsByOneRopeAtMost(problem.arrangement, arrangement),
          )
          .map(
            ({ text }) =>
              `${problem.text} と ${text}: ロープ1本以内しか違わない`,
          ),
  );
}

const workers = defineWorkers(import.meta.url, {
  evaluateRange,
  listEntryFailures,
  listNearPairs,
});

function listArrangementFailures(difficulty: DifficultyLevel): string[] {
  const entries = listRopeUntanglePoolEntries(difficulty);
  const arrangements = entries.map(([text]) =>
    parseRopeUntangleArrangement(text),
  );
  const similarCount = listSimilarPositions(
    arrangements.map((arrangement) => ({ arrangement })),
  ).length;
  const conditions = listRopeUntangleGenerationConditions(difficulty);
  const quotas = shareQuotas(difficulty, defaultPerLevel);
  const counts = conditions.map(
    ({ holeCount, ropeCount, pinnedEndCount }) =>
      arrangements.filter(
        ({ board, ropes }) =>
          board.holeCount === holeCount &&
          ropes.length === ropeCount &&
          board.pinnedHoles.length === pinnedEndCount,
      ).length,
  );
  console.log(
    `L${difficulty}: ${entries.length}問（${conditions
      .map(
        (condition, index) =>
          `${describeConditions(condition)} ${counts[index]}問`,
      )
      .join("、")}）、直前の3問と似る問題 ${similarCount}問`,
  );
  return [
    ...(counts.join() === quotas.join()
      ? []
      : [`L${difficulty}: 作る条件ごとの件数が決めた数と違う`]),
    ...(similarCount === 0 ? [] : [`L${difficulty}: 似た問題が続く`]),
  ];
}

async function verifyPool(): Promise<void> {
  const jobs = options.readPositiveInteger("jobs", 3);
  const startedAt = performance.now();
  const problems = listPooledEntries();
  const problemIds = problems.map(({ entry }) =>
    createProblemId(toRopeUntanglePooledProblem(entry).identity),
  );
  const failures = [
    ...(new Set(problemIds).size === problemIds.length
      ? []
      : ["問題 ID が重なる"]),
    ...difficultyLevels.flatMap(({ id }) => listArrangementFailures(id)),
    ...(
      await workers.runInProcesses(
        "listNearPairs",
        Array.from({ length: jobs }, (_, part) => ({
          part,
          partCount: jobs,
        })),
        jobs,
      )
    ).flat(),
    ...(
      await workers.runInProcesses("listEntryFailures", problems, jobs)
    ).flat(),
  ];
  for (const failure of failures) {
    console.error(failure);
  }
  console.log(
    `${problems.length}問を確かめた（${((performance.now() - startedAt) / 1000).toFixed(0)}秒）。誤り ${failures.length}件`,
  );
  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

if (isWorkerProcess()) {
  await workers.serve();
} else if (options.has("verify")) {
  await verifyPool();
} else {
  await generatePool();
}
