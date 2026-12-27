import { readFileSync, writeFileSync } from "node:fs";
import { difficultyLevels, isInNumericRange } from "@/games/difficulty";
import {
  assessSolitaireDifficulty,
  type SolitaireDifficulty,
  type SolitaireDifficultyAssessment,
  solitaireLevelCriteria,
  solitaireTrapBandRanges,
} from "@/games/solitaire/difficulty";
import {
  analyzeSolitaireDifficulty,
  needsSolitaireTrapAnalysis,
  type SolitaireNaturalAnalysis,
  type SolitaireNaturalTier,
  type SolitaireTrapAnalysis,
  summarizeSolitaireNaturalPlay,
  summarizeSolitaireTraps,
} from "@/games/solitaire/problem/difficulty-analysis";
import { analyzeNaturalPlay } from "@/games/solitaire/problem/generation/natural-graph";
import type { ReadingMove } from "@/games/solitaire/problem/generation/reading-model";
import { replaySolitaireSolution } from "@/games/solitaire/problem/generation/solution-replay";
import { findSolitaireSolution } from "@/games/solitaire/problem/generation/solution-search";
import { measureSolitaireSolutionWorkload } from "@/games/solitaire/problem/generation/solution-workload";
import {
  analyzeNaturalTraps,
  measureTrapWork,
  type SolitaireTrapWork,
} from "@/games/solitaire/problem/generation/trap-analysis";
import { generateSolitaireProblem } from "@/games/solitaire/problem/generator";
import {
  createSolitaireProblemIdentity,
  SOLITAIRE_GENERATOR_VERSION,
  type SolitaireProblem,
} from "@/games/solitaire/problem/problem";
import {
  restoreSolitairePoolEntry,
  type SolitaireProblemPool,
  type SolitaireProblemPoolEntry,
} from "@/games/solitaire/problem/problem-pool";
import { countOccurrences } from "../toolkit/counts";
import {
  appendJsonLines,
  readJsonLinesInProgress,
  resumeJsonLines,
} from "../toolkit/jsonl";
import { readToolOptions } from "../toolkit/options";
import { formatPoolJson } from "../toolkit/pool-json";
import { correlateEnoughRanks, exceedingQuantile } from "../toolkit/statistics";
import { defineWorkers, drainQueue, isWorkerProcess } from "../toolkit/workers";

const usage = `Usage: bun run --cwd problem-pools generate solitaire --cache <path> [options]

候補番号 0, 1, 2, … の順に配り、段 T（素朴な解き方の網）を求める。段 T で分類が決まらない候補だけ、解けるかを確かめ、
読むモデルで罠を調べて分類する。各レベルに分類された候補を候補番号の順に先頭から採る。採る問題はワーカー数に依存しない。
採った問題ごとに解き筋を見つけ直し、速さの基準時間に使う作業の量（組札へ運ぶ52手のほかに打つ手の数）を数えて問題集に持つ。
候補ごとの結果は --cache の JSONL に1行ずつ足す。在れば読み、まだ無い候補から続ける。
段 T が2の候補はレベル2・3、段 T が3の候補はレベル4・5 にしか入らないので、その2つのレベルが番号の小さい候補で埋まった後は、
その段の候補の罠を調べない（採る問題は変わらない）。

Options:
  --cache <path>         候補ごとの結果の JSONL（必須）
  --per-level <n>        各レベルの問題数 (default: 500)
  --jobs <n>             並列ワーカー数 (default: 4)
  --batch <n>            1つのワーカーに渡す候補の数 (default: 8)
  --stop-after <sec>     この秒数を過ぎたら新しい候補を流さず、流している候補を終えて止める（問題集は書かない）
  --stats                候補を流さず、キャッシュの統計だけを出す
  --refresh-work         作業量（検査 A5）を前の数え方で数えた候補を分析し直し、キャッシュに足す（分類は変わらない）
  --verify               問題集を書かず、今の問題集の全問を最初から分析し直してレベルを確かめ、解き筋を見つけ直して
                         遊ぶ画面の規則で1手ずつ打ち直し、作業の量を数え直す。件数・候補番号の順・重複も確かめる
  --level <id>           --verify で、このレベルの問題だけを分析し直す（件数・順・重複は全レベルで確かめる）`;

const options = readToolOptions(usage, {
  values: ["cache", "per-level", "jobs", "batch", "stop-after", "level"],
  flags: ["verify", "refresh-work", "stats"],
});

const outputPath = new URL(
  "../../frontend/src/games/solitaire/problem/problem-pool.json",
  import.meta.url,
);

type CandidateTraps = SolitaireTrapAnalysis & {
  work: SolitaireTrapWork | null;
};

/**
 * 1候補の結果。`stage` は、段 T で分類が決まった（`decided`）、段 T のレベルが埋まっていて罠を調べなかった（`skipped`）、
 * 解き筋が見つからない（`invalid`）、罠を調べた（`traps`）のどれか。`assessment` は `skipped` のときだけ `null`。
 */
type CandidateRecord = {
  candidate: number;
  tiers: SolitaireNaturalAnalysis["tiers"];
  safeTier: SolitaireNaturalTier | null;
  graphNodes: number;
  stage: "decided" | "skipped" | "invalid" | "traps";
  traps: CandidateTraps | null;
  assessment: SolitaireDifficultyAssessment | null;
  seconds: { natural: number; solution: number; traps: number };
};

function roundSeconds(milliseconds: number): number {
  return Number((milliseconds / 1000).toFixed(3));
}

function dealCandidate(candidate: number): SolitaireProblem {
  return generateSolitaireProblem(
    createSolitaireProblemIdentity(String(candidate)),
  ).problem;
}

function analyzeCandidate({
  candidate,
  skippedTiers,
}: {
  candidate: number;
  skippedTiers: readonly SolitaireNaturalTier[];
}): CandidateRecord {
  const problem = dealCandidate(candidate);
  const startedAt = performance.now();
  const play = analyzeNaturalPlay(problem);
  const natural = summarizeSolitaireNaturalPlay(play);
  const naturalAt = performance.now();
  const base = {
    candidate,
    tiers: natural.tiers,
    safeTier: natural.safeTier,
    graphNodes: natural.graphNodeCount,
  };
  function seconds(solutionAt: number, trapsAt: number) {
    return {
      natural: roundSeconds(naturalAt - startedAt),
      solution: roundSeconds(solutionAt - naturalAt),
      traps: roundSeconds(trapsAt - solutionAt),
    };
  }
  if (!needsSolitaireTrapAnalysis(natural)) {
    return {
      ...base,
      stage: "decided",
      traps: null,
      assessment: assessSolitaireDifficulty({
        status: "analyzed",
        natural,
        traps: null,
      }),
      seconds: seconds(naturalAt, naturalAt),
    };
  }
  if (skippedTiers.includes(natural.tiers.full!)) {
    return {
      ...base,
      stage: "skipped",
      traps: null,
      assessment: null,
      seconds: seconds(naturalAt, naturalAt),
    };
  }
  const solution = findSolitaireSolution(problem);
  const solutionAt = performance.now();
  if (solution === null) {
    return {
      ...base,
      stage: "invalid",
      traps: null,
      assessment: { status: "invalid" },
      seconds: seconds(solutionAt, solutionAt),
    };
  }
  const naturalTraps = analyzeNaturalTraps(play);
  const traps = summarizeSolitaireTraps(naturalTraps);
  const trapsAt = performance.now();
  const assessment = assessSolitaireDifficulty({
    status: "analyzed",
    natural,
    traps,
  });
  return {
    ...base,
    stage: "traps",
    traps: {
      ...traps,
      work:
        assessment.status === "classified"
          ? measureTrapWork(play.graph, naturalTraps.labels)
          : null,
    },
    assessment,
    seconds: seconds(solutionAt, trapsAt),
  };
}

function readCachePath(): string {
  const path = options.read("cache");
  if (!path) {
    throw new Error(`--cache is required\n\n${usage}`);
  }
  return path;
}

/** 同じ候補の記録が2つあれば、後のものを使う。 */
function indexByCandidate(
  records: readonly CandidateRecord[],
): Map<number, CandidateRecord> {
  return new Map(records.map((record) => [record.candidate, record]));
}

/** 旧記録の作業量をA5の検査に混ぜない。 */
function hasCurrentWork(record: CandidateRecord): boolean {
  const work = record.traps?.work;
  return (
    work === null ||
    work === undefined ||
    typeof work.chosenPlacements === "number"
  );
}

function levelOf(record: CandidateRecord): SolitaireDifficulty | null {
  return record.assessment?.status === "classified"
    ? record.assessment.difficulty
    : null;
}

const levelIds = difficultyLevels.map(({ id }) => id);

/** 段 T ごとの、その段の候補が入り得るレベル。 */
const levelsByTier = {
  1: levelIds.filter((id) => solitaireLevelCriteria[id].tier === 1),
  2: levelIds.filter((id) => solitaireLevelCriteria[id].tier === 2),
  3: levelIds.filter((id) => solitaireLevelCriteria[id].tier === 3),
} as const satisfies Record<SolitaireNaturalTier, SolitaireDifficulty[]>;

function countLevelsBelow(
  records: ReadonlyMap<number, CandidateRecord>,
  limit: number,
): Record<SolitaireDifficulty, number> {
  const counts = Object.fromEntries(levelIds.map((id) => [id, 0])) as Record<
    SolitaireDifficulty,
    number
  >;
  for (const record of records.values()) {
    const level = levelOf(record);
    if (level !== null && record.candidate < limit) {
      counts[level] += 1;
    }
  }
  return counts;
}

/** 埋まった段は罠を追加で調べなくてよい。 */
function listFilledTiers(
  records: ReadonlyMap<number, CandidateRecord>,
  limit: number,
  perLevel: number,
): SolitaireNaturalTier[] {
  const counts = countLevelsBelow(records, limit);
  return ([2, 3] as const).filter((tier) =>
    levelsByTier[tier].every((id) => counts[id] >= perLevel),
  );
}

function findCompletePrefix(records: ReadonlyMap<number, CandidateRecord>) {
  let prefix = 0;
  while (records.has(prefix)) {
    prefix += 1;
  }
  return prefix;
}

/** 各レベルの先頭 `perLevel` 問。番号の小さい候補がすべてそろっていなければ `null`。 */
function selectPool(
  records: ReadonlyMap<number, CandidateRecord>,
  perLevel: number,
): Record<SolitaireDifficulty, number[]> | null {
  const prefix = findCompletePrefix(records);
  const levels = Object.fromEntries(
    levelIds.map((id) => [id, [] as number[]]),
  ) as Record<SolitaireDifficulty, number[]>;
  for (let candidate = 0; candidate < prefix; candidate += 1) {
    const level = levelOf(records.get(candidate)!);
    if (level !== null && levels[level].length < perLevel) {
      levels[level].push(candidate);
    }
  }
  return levelIds.every((id) => levels[id].length === perLevel) ? levels : null;
}

function describeDistribution(values: readonly number[]): string {
  if (values.length === 0) {
    return "-";
  }
  const sorted = [...values].sort((left, right) => left - right);
  function format(value: number): string {
    return String(Number(value.toFixed(2)));
  }
  return `min=${format(sorted[0]!)} p10=${format(exceedingQuantile(sorted, 0.1))} median=${format(exceedingQuantile(sorted, 0.5))} p90=${format(exceedingQuantile(sorted, 0.9))} p99=${format(exceedingQuantile(sorted, 0.99))} max=${format(sorted.at(-1)!)}`;
}

function formatShare(count: number, total: number): string {
  return `${count}（${total === 0 ? "-" : ((100 * count) / total).toFixed(2)}%）`;
}

function describeAssessment(record: CandidateRecord): string {
  const { assessment } = record;
  if (assessment === null) {
    return "skipped";
  }
  switch (assessment.status) {
    case "classified":
      return `L${assessment.difficulty}`;
    case "invalid":
      return "invalid";
    default:
      return `${assessment.status}:${assessment.reason}`;
  }
}

/** 段 T（4変種）の型。段1・段3 は4変種で同じとき、`mixed` は変わるとき、`null` は網が大きすぎたとき。 */
function describeTiers(record: CandidateRecord): string {
  const values = Object.values(record.tiers);
  if (values.some((tier) => tier === null)) {
    return "null";
  }
  if (record.tiers.full === 2) {
    return "T2";
  }
  return values.every((tier) => tier === record.tiers.full)
    ? `T${record.tiers.full}`
    : `T${record.tiers.full}-mixed`;
}

function countBy<T>(
  values: readonly T[],
  key: (value: T) => string,
): Map<string, number> {
  return new Map(countOccurrences(values.map(key), { numeric: true }));
}

function describeWork(
  records: readonly CandidateRecord[],
  pool: Record<SolitaireDifficulty, number[]> | null,
): string[] {
  const selected = pool ? new Set(levelIds.flatMap((id) => pool[id])) : null;
  const lines = [
    `検査 A5（${pool ? "問題集の問題" : "分類された候補すべて"}。G は確かな致命の手の G の最大、手数はその手の後に詰むまでの素朴な手の数）:`,
  ];
  const byLevel = new Map<
    SolitaireDifficulty,
    { record: CandidateRecord; work: SolitaireTrapWork }[]
  >();
  let missing = 0;
  for (const record of records) {
    const level = levelOf(record);
    const work = record.traps?.work;
    if (level === null || (selected && !selected.has(record.candidate))) {
      continue;
    }
    if (!hasCurrentWork(record)) {
      missing += 1;
      continue;
    }
    if (!work) {
      continue;
    }
    byLevel.set(level, [...(byLevel.get(level) ?? []), { record, work }]);
  }
  if (missing > 0) {
    lines.push(
      `  作業量を数え直していない ${missing} 問を除く（--refresh-work で数え直す）`,
    );
  }
  for (const id of levelIds) {
    const items = byLevel.get(id) ?? [];
    if (items.length === 0) {
      continue;
    }
    const band = solitaireLevelCriteria[id].trapBand;
    const correlation = correlateEnoughRanks(
      items.map(({ work }) => work.depth),
      items.map(({ work }) => work.moves),
    );
    const sameAsFine = items.filter(
      ({ record, work }) => work.depth === record.traps?.all.fine.low,
    ).length;
    lines.push(
      `  L${id}: ${items.length}問 順位相関(G, 手数)=${correlation === null ? "-" : correlation.toFixed(3)} 手数 ${describeDistribution(items.map(({ work }) => work.moves))}`,
      `    G が G_f（鎖からの下限を含む区切り方の下端）と同じ問題: ${formatShare(sameAsFine, items.length)}`,
    );
    const counts: readonly {
      label: string;
      count(work: SolitaireTrapWork): number;
    }[] = [
      {
        label: "G",
        count({ depth }) {
          return depth;
        },
      },
      {
        label: "強制手で置いた札を除いた G",
        count(work) {
          return work.depth - work.forcedPlacements;
        },
      },
      {
        label: "安全な組札送りで置いた札を除いた G",
        count(work) {
          return work.depth - work.safePlacements;
        },
      },
      {
        label: "強制手と安全な組札送りで置いた札を除いた G",
        count(work) {
          return work.chosenPlacements;
        },
      },
    ];
    for (const { label, count } of counts) {
      const values = items.map(({ work }) => count(work));
      const sameBand = values.filter(
        (value) =>
          band !== null &&
          isInNumericRange(value, solitaireTrapBandRanges[band]),
      ).length;
      lines.push(
        `    ${label}: ${describeDistribution(values)}、レベルと同じ段 ${formatShare(sameBand, values.length)}`,
      );
    }
  }
  for (const tier of [2, 3] as const) {
    const [lower, upper] = levelsByTier[tier];
    const items = [
      ...(byLevel.get(lower!) ?? []),
      ...(byLevel.get(upper!) ?? []),
    ];
    if (items.length === 0) {
      continue;
    }
    const sortedMoves = items
      .map(({ work }) => work.moves)
      .sort((a, b) => a - b);
    const cuts = [
      exceedingQuantile(sortedMoves, 1 / 3),
      exceedingQuantile(sortedMoves, 2 / 3),
    ];
    const layers: readonly {
      label: string;
      test(moves: number): boolean;
    }[] = [
      {
        label: `手数 ≤ ${cuts[0]}`,
        test(moves) {
          return moves <= cuts[0]!;
        },
      },
      {
        label: `${cuts[0]} < 手数 ≤ ${cuts[1]}`,
        test(moves) {
          return moves > cuts[0]! && moves <= cuts[1]!;
        },
      },
      {
        label: `手数 > ${cuts[1]}`,
        test(moves) {
          return moves > cuts[1]!;
        },
      },
    ];
    lines.push(
      `  段 T ${tier} の手数の層ごとの L${lower} / L${upper}: ${layers
        .map(({ label, test }) => {
          const inLayer = items.filter(({ work }) => test(work.moves));
          return `${label} ${inLayer.filter(({ record }) => levelOf(record) === lower).length} / ${inLayer.filter(({ record }) => levelOf(record) === upper).length}`;
        })
        .join("、")}`,
    );
  }
  return lines;
}

function describeLevelFeatures(
  records: readonly CandidateRecord[],
  pool: Record<SolitaireDifficulty, number[]> | null,
): string[] {
  const selected = pool ? new Set(levelIds.flatMap((id) => pool[id])) : null;
  const lines = [
    `レベルごとの特徴（${pool ? "問題集の問題" : "分類された候補すべて"}）:`,
  ];
  for (const id of levelIds) {
    const items = records.filter(
      (record) =>
        levelOf(record) === id &&
        (selected === null || selected.has(record.candidate)),
    );
    if (items.length === 0) {
      continue;
    }
    const withTraps = items.flatMap(({ traps }) => (traps ? [traps] : []));
    const features = [
      ["網の節点", items.map(({ graphNodes }) => graphNodes)],
      ["G_f", withTraps.map(({ all }) => all.fine.low!)],
      ["G_b", withTraps.map(({ all }) => all.choice.high!)],
      [
        "確かな致命の手（規則の1手）",
        withTraps.map(({ all }) => all.fine.sure),
      ],
      ["読むモデルの局面", withTraps.map(({ oracle }) => oracle.nodes)],
      [
        "1問の時間（CPU 秒）",
        items.map(
          ({ seconds }) => seconds.natural + seconds.solution + seconds.traps,
        ),
      ],
    ] as const;
    const safeTierDiffers = items.filter(
      ({ tiers, safeTier }) => safeTier !== tiers.full,
    ).length;
    lines.push(
      `  L${id}: ${items.length}問（安全な札をすぐ送る網の段が全体の段と違う問題 ${safeTierDiffers}）`,
    );
    for (const [label, values] of features) {
      if (values.length > 0) {
        lines.push(`    ${label}: ${describeDistribution(values)}`);
      }
    }
  }
  return lines;
}

function describeRecords(
  records: ReadonlyMap<number, CandidateRecord>,
  perLevel: number,
): string[] {
  const prefix = findCompletePrefix(records);
  const ordered = [...records.values()].sort(
    (left, right) => left.candidate - right.candidate,
  );
  const firstSkipped = ordered.find(({ stage }) => stage === "skipped");
  const fullPrefix = Math.min(prefix, firstSkipped?.candidate ?? prefix);
  const full = ordered.filter(({ candidate }) => candidate < fullPrefix);
  const lines = [
    `候補 ${records.size}（0〜${prefix - 1} がそろう）。罠をすべて調べた候補 0〜${fullPrefix - 1}（${full.length}件）の内訳:`,
  ];
  for (const [label, count] of countBy(full, describeTiers)) {
    lines.push(`  段 T ${label}: ${formatShare(count, full.length)}`);
  }
  for (const [label, count] of countBy(full, describeAssessment)) {
    lines.push(`  ${label}: ${formatShare(count, full.length)}`);
  }
  const unsupported = full.filter(
    ({ assessment }) => assessment?.status === "unsupported",
  );
  const solvable = full.filter(
    ({ stage, assessment }) =>
      assessment?.status !== "invalid" &&
      (stage === "traps" || levelOf({ assessment } as CandidateRecord) === "1"),
  );
  lines.push(
    `  評価不能: 候補の ${formatShare(unsupported.length, full.length)}、解けると確かめた候補（段 T1 と、罠を調べた候補）の中で ${formatShare(
      unsupported.filter(({ stage }) => stage === "traps").length,
      solvable.length,
    )}`,
  );
  for (const tier of ["T2", "T3"]) {
    const inTier = full.filter(
      (record) => describeTiers(record) === tier && record.stage === "traps",
    );
    lines.push(
      `  評価不能（${tier}、解ける候補の中）: ${formatShare(
        inTier.filter(({ assessment }) => assessment?.status === "unsupported")
          .length,
        inTier.length,
      )}`,
    );
  }
  const counts = countLevelsBelow(records, prefix);
  lines.push(
    `すべての候補での各レベルの数: ${levelIds.map((id) => `L${id} ${counts[id]}`).join("・")}（各 ${perLevel} 問）`,
  );
  for (const id of levelIds) {
    const accepted = ordered.filter((record) => levelOf(record) === id);
    if (accepted.length >= perLevel) {
      lines.push(
        `  L${id} の ${perLevel} 問目は候補 ${accepted[perLevel - 1]!.candidate}`,
      );
    }
  }
  const totals = ordered.reduce(
    (sum, { seconds }) => ({
      natural: sum.natural + seconds.natural,
      solution: sum.solution + seconds.solution,
      traps: sum.traps + seconds.traps,
    }),
    { natural: 0, solution: 0, traps: 0 },
  );
  const total = totals.natural + totals.solution + totals.traps;
  lines.push(
    `時間（CPU 秒）: 合計 ${total.toFixed(0)}（段 T ${totals.natural.toFixed(0)}・解けるか ${totals.solution.toFixed(0)}・罠 ${totals.traps.toFixed(0)}）`,
    `  1候補: ${describeDistribution(ordered.map(({ seconds }) => seconds.natural + seconds.solution + seconds.traps))}`,
  );
  for (const [label, items] of countByRecords(ordered)) {
    lines.push(
      `  ${label}: ${describeDistribution(items.map(({ seconds }) => seconds.natural + seconds.solution + seconds.traps))}`,
    );
  }
  lines.push(
    `  網の節点（素朴な手すべて）: ${describeDistribution(ordered.map(({ graphNodes }) => graphNodes))}`,
  );
  const pool = selectPool(records, perLevel);
  lines.push(
    ...describeLevelFeatures(ordered, pool),
    ...describeWork(ordered, pool),
  );
  return lines;
}

function countByRecords(
  records: readonly CandidateRecord[],
): Map<string, CandidateRecord[]> {
  const groups = new Map<string, CandidateRecord[]>();
  for (const record of records) {
    const label =
      record.stage === "traps" ? describeAssessment(record) : record.stage;
    groups.set(label, [...(groups.get(label) ?? []), record]);
  }
  return new Map(
    [...groups].sort(([left], [right]) =>
      left.localeCompare(right, "en", { numeric: true }),
    ),
  );
}

/** 採った問題の解き筋を見つけ、作業の量を数えて問題集の1問にする。 */
function createPoolEntry(candidate: number): SolitaireProblemPoolEntry {
  const solution = findSolitaireSolution(dealCandidate(candidate));
  if (solution === null) {
    throw new Error(`候補 ${candidate} の解き筋が見つからない`);
  }
  return [candidate, measureSolitaireSolutionWorkload(solution).extraMoveCount];
}

async function runGenerate(): Promise<void> {
  const cachePath = readCachePath();
  const perLevel = options.readPositiveInteger("per-level", 500);
  const jobs = options.readPositiveInteger("jobs", 4);
  const batchSize = options.readPositiveInteger("batch", 8);
  const stopAfter = Number(
    options.read("stop-after") ?? Number.POSITIVE_INFINITY,
  );
  const records = indexByCandidate(resumeJsonLines(cachePath));
  const startedAt = performance.now();
  const known = [...records.keys()];
  const end = known.length === 0 ? 0 : Math.max(...known) + 1;
  const gaps = Array.from({ length: end }, (_, candidate) => candidate).filter(
    (candidate) => !records.has(candidate),
  );
  let next = end;
  let added = 0;
  function isFilledBelow(limit: number): boolean {
    const counts = countLevelsBelow(records, limit);
    return levelIds.every((id) => counts[id] >= perLevel);
  }
  function takeBatch(): number[] {
    if (gaps.length > 0) {
      return gaps.splice(0, batchSize);
    }
    if (isFilledBelow(next)) {
      return [];
    }
    const batch = Array.from({ length: batchSize }, (_, index) => next + index);
    next += batchSize;
    return batch;
  }
  function onRecord(record: CandidateRecord): void {
    appendJsonLines(cachePath, [record]);
    records.set(record.candidate, record);
    added += 1;
    if (added % 200 === 0) {
      const counts = countLevelsBelow(records, Number.POSITIVE_INFINITY);
      console.error(
        `${records.size} 候補（今回 ${added}、${((performance.now() - startedAt) / 1000).toFixed(0)}s）: ${levelIds.map((id) => `L${id} ${counts[id]}`).join(" ")}`,
      );
    }
  }
  await Promise.all(
    Array.from({ length: jobs }, async () => {
      while ((performance.now() - startedAt) / 1000 < stopAfter) {
        const batch = takeBatch();
        if (batch.length === 0) {
          return;
        }
        const skippedTiers = listFilledTiers(records, batch[0]!, perLevel);
        await workers.runInOneProcess(
          "analyzeCandidate",
          batch.map((candidate) => ({ candidate, skippedTiers })),
          onRecord,
        );
      }
    }),
  );
  console.log(
    [
      `今回 ${added} 候補（${((performance.now() - startedAt) / 1000).toFixed(0)}s, jobs=${jobs}）`,
      ...describeRecords(records, perLevel),
    ].join("\n"),
  );
  const pool = selectPool(records, perLevel);
  if (pool === null) {
    console.log(
      "まだ各レベルの問題がそろっていない。同じ --cache で続きを流す。",
    );
    return;
  }
  const entries = Object.fromEntries(
    levelIds.map((id) => [id, pool[id].map(createPoolEntry)]),
  ) as Record<SolitaireDifficulty, SolitaireProblemPoolEntry[]>;
  writeFileSync(
    outputPath,
    formatPoolJson({ generatorVersion: SOLITAIRE_GENERATOR_VERSION }, entries),
  );
  console.log(`問題集を書いた: ${Bun.fileURLToPath(outputPath)}`);
}

async function runRefreshWork(): Promise<void> {
  const cachePath = readCachePath();
  const jobs = options.readPositiveInteger("jobs", 4);
  const batchSize = options.readPositiveInteger("batch", 8);
  const records = indexByCandidate(resumeJsonLines(cachePath));
  const stale = [...records.values()]
    .filter((record) => !hasCurrentWork(record))
    .map(({ candidate }) => candidate)
    .sort((left, right) => left - right);
  const total = stale.length;
  const startedAt = performance.now();
  const batches = Array.from(
    { length: Math.ceil(total / batchSize) },
    (_, part) => stale.slice(part * batchSize, (part + 1) * batchSize),
  );
  await drainQueue(batches, jobs, async (batch) => {
    await workers.runInOneProcess(
      "analyzeCandidate",
      batch.map((candidate) => ({ candidate, skippedTiers: [] })),
      (record) => appendJsonLines(cachePath, [record]),
    );
  });
  console.log(
    `作業量を数え直した候補 ${total}（${((performance.now() - startedAt) / 1000).toFixed(0)}s, jobs=${jobs}）`,
  );
}

function readCurrentPool(): SolitaireProblemPool {
  return JSON.parse(readFileSync(outputPath, "utf8")) as SolitaireProblemPool;
}

type VerifiedEntry = {
  entry: SolitaireProblemPoolEntry;
  ok: boolean;
  replayed: boolean;
  extraMoveCount: number | null;
  assessment: SolitaireDifficultyAssessment;
  moveKinds: string[];
  solutionLength: number | null;
};

function verifyEntry({
  difficulty,
  entry,
}: {
  difficulty: SolitaireDifficulty;
  entry: SolitaireProblemPoolEntry;
}): VerifiedEntry {
  const { problem } = restoreSolitairePoolEntry(entry);
  const assessment = assessSolitaireDifficulty(
    analyzeSolitaireDifficulty(problem),
  );
  const solution = findSolitaireSolution(problem);
  const replayed =
    solution !== null && replaySolitaireSolution(problem, solution);
  const extraMoveCount =
    solution && measureSolitaireSolutionWorkload(solution).extraMoveCount;
  const ok =
    replayed &&
    extraMoveCount === entry[1] &&
    assessment.status === "classified" &&
    assessment.difficulty === difficulty;
  return {
    entry,
    ok,
    replayed,
    extraMoveCount,
    assessment,
    moveKinds: [...new Set(solution?.map(describeSolutionMove))],
    solutionLength: solution?.filter(({ kind }) => kind !== "F").length ?? null,
  };
}

const workers = defineWorkers(import.meta.url, {
  analyzeCandidate,
  verifyEntry,
});

/** 件数・候補番号の順・レベルをまたぐ重なりと、同じ配り方の重複（候補番号が違っても配り方が同じもの）を確かめる。 */
function checkPoolEntries(
  pool: SolitaireProblemPool,
  perLevel: number,
): string[] {
  const failures: string[] = [];
  const seen = new Map<number, SolitaireDifficulty>();
  const deals = new Map<string, number>();
  for (const id of levelIds) {
    const entries = pool.levels[id];
    if (entries.length !== perLevel) {
      failures.push(`L${id}: ${entries.length}問（${perLevel}問のはず）`);
    }
    entries.forEach((entry, index) => {
      const [candidate] = entry;
      if (index > 0 && entries[index - 1]![0] >= candidate) {
        failures.push(`L${id}: 候補 ${candidate} が番号の順に並んでいない`);
      }
      const other = seen.get(candidate);
      if (other !== undefined) {
        failures.push(`候補 ${candidate} が L${other} と L${id} の両方にある`);
      }
      seen.set(candidate, id);
      const deal = JSON.stringify(restoreSolitairePoolEntry(entry).problem);
      const same = deals.get(deal);
      if (same !== undefined) {
        failures.push(`候補 ${same} と ${candidate} が同じ配り方`);
      }
      deals.set(deal, candidate);
    });
  }
  return failures;
}

/** 解き筋の手の種類（`F` は山札の札なら `F(stock)`、足場を使う手は足場の出どころを添える）。 */
function describeSolutionMove({ kind, from, chain }: ReadingMove): string {
  const sources = [...new Set(chain.map(({ source }) => source))];
  return `${kind}${kind === "F" && from < 0 ? "(stock)" : ""}${sources.length > 0 ? `+${sources.join("/")}` : ""}`;
}

async function runVerify(): Promise<void> {
  const jobs = options.readPositiveInteger("jobs", 4);
  const perLevel = options.readPositiveInteger("per-level", 500);
  const onlyLevel = options.read("level") as SolitaireDifficulty | undefined;
  const pool = readCurrentPool();
  const startedAt = performance.now();
  const chunkSize = 25;
  const failures = checkPoolEntries(pool, perLevel);
  if (pool.generatorVersion !== SOLITAIRE_GENERATOR_VERSION) {
    failures.push(`問題集の生成器の版 ${pool.generatorVersion} が今の版と違う`);
  }
  const verifiedLevels = levelIds.filter(
    (id) => onlyLevel === undefined || id === onlyLevel,
  );
  const chunks = verifiedLevels.flatMap((id) =>
    Array.from(
      { length: Math.ceil(pool.levels[id].length / chunkSize) },
      (_, part) => ({ difficulty: id, first: part * chunkSize }),
    ),
  );
  let total = 0;
  const moveKindCounts = new Map<SolitaireDifficulty, Map<string, number>>();
  const solutionLengths = new Map<SolitaireDifficulty, number[]>();
  const extraMoveCounts = new Map<SolitaireDifficulty, number[]>();
  await drainQueue(chunks, jobs, async ({ difficulty, first }) => {
    let results: VerifiedEntry[];
    try {
      results = await workers.runInOneProcess(
        "verifyEntry",
        pool.levels[difficulty]
          .slice(first, first + chunkSize)
          .map((entry) => ({ difficulty, entry })),
      );
    } catch {
      failures.push(`L${difficulty} ${first}〜: 検証のワーカーが失敗した`);
      return;
    }
    for (const result of results) {
      total += 1;
      const counts =
        moveKindCounts.get(difficulty) ?? new Map<string, number>();
      for (const kind of result.moveKinds) {
        counts.set(kind, (counts.get(kind) ?? 0) + 1);
      }
      moveKindCounts.set(difficulty, counts);
      extraMoveCounts.set(difficulty, [
        ...(extraMoveCounts.get(difficulty) ?? []),
        result.entry[1],
      ]);
      if (result.solutionLength !== null) {
        solutionLengths.set(difficulty, [
          ...(solutionLengths.get(difficulty) ?? []),
          result.solutionLength,
        ]);
      }
      if (!result.ok) {
        failures.push(
          `L${difficulty} 候補 ${result.entry[0]}: 解き筋の打ち直し ${result.replayed ? "通った" : "通らない"}、作業の量 ${result.extraMoveCount}（問題集は ${result.entry[1]}）、${JSON.stringify(result.assessment)}`,
        );
      }
    }
  });
  const expected = verifiedLevels.reduce(
    (sum, id) => sum + pool.levels[id].length,
    0,
  );
  if (total !== expected) {
    failures.push(
      `検証した問題の数 ${total} が問題集の問題の数 ${expected} と違う`,
    );
  }
  console.log(
    [
      ...failures,
      "解き筋に使った手の種類（その種類の手を1つ以上使った問題の数）:",
      ...verifiedLevels.map(
        (id) =>
          `  L${id}: ${[...(moveKindCounts.get(id) ?? [])]
            .sort(([left], [right]) => left.localeCompare(right))
            .map(([kind, count]) => `${kind} ${count}`)
            .join("・")}`,
      ),
      "解き筋の手数（組札へ送る手を除く。見つけ直した解き筋の手数で、最短ではない）:",
      ...verifiedLevels.map(
        (id) =>
          `  L${id}: ${describeDistribution(solutionLengths.get(id) ?? [])}`,
      ),
      "作業の量（組札へ運ぶ52手のほかに打つ手の数。速さの基準時間に使う）:",
      ...verifiedLevels.map(
        (id) =>
          `  L${id}: ${describeDistribution(extraMoveCounts.get(id) ?? [])}`,
      ),
      `${verifiedLevels.map((id) => `L${id}`).join("・")} の ${total}問を検証（${((performance.now() - startedAt) / 1000).toFixed(1)}s, jobs=${jobs}）: 不合格 ${failures.length}`,
    ].join("\n"),
  );
  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

async function runMain(): Promise<void> {
  if (options.has("verify")) {
    await runVerify();
  } else if (options.has("refresh-work")) {
    await runRefreshWork();
  } else if (options.has("stats")) {
    console.log(
      describeRecords(
        indexByCandidate(readJsonLinesInProgress(readCachePath())),
        options.readPositiveInteger("per-level", 500),
      ).join("\n"),
    );
  } else {
    await runGenerate();
  }
}
if (isWorkerProcess()) {
  await workers.serve();
} else {
  await runMain();
}
