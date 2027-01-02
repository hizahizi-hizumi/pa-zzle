import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import {
  assessNumberPyramidDifficulty,
  classifyNumberPyramidReading,
  NUMBER_PYRAMID_DIFFICULTY_MODEL_VERSION,
  type NumberPyramidDifficulty,
} from "@/games/number-pyramid/difficulty";
import {
  analyzeNumberPyramidReading,
  measureNumberPyramidWorkload,
  numberPyramidReadingLimits,
} from "@/games/number-pyramid/problem/difficulty-analysis";
import { stackNumberPyramidBase } from "@/games/number-pyramid/problem/generation/answer-index";
import {
  generateNumberPyramidCandidate,
  type NumberPyramidCandidate,
  type NumberPyramidCandidateKey,
  showNumberPyramidClues,
} from "@/games/number-pyramid/problem/generation/candidate";
import {
  type EnumeratedNumberPyramidProblem,
  enumerateNumberPyramidProblems,
  listNumberPyramidAnswersUpToMirror,
} from "@/games/number-pyramid/problem/generation/enumeration";
import {
  arrangeNumberPyramidLevel,
  interleaveNumberPyramidSizes,
} from "@/games/number-pyramid/problem/generation/pool-order";
import {
  describeNumberPyramidPoolProblem,
  judgeNumberPyramidPoolProblem,
  type NumberPyramidPoolDecision,
  type NumberPyramidPoolProblem,
} from "@/games/number-pyramid/problem/generation/pool-rules";
import { readNumberPyramid } from "@/games/number-pyramid/problem/generation/read-model";
import { listNumberPyramidAnswers } from "@/games/number-pyramid/problem/generation/solver";
import { mirrorNumberPyramidCandidate } from "@/games/number-pyramid/problem/generation/symmetry";
import {
  NUMBER_PYRAMID_GENERATOR_VERSION,
  type NumberPyramidBaseSize,
} from "@/games/number-pyramid/problem/problem";
import {
  listNumberPyramidPoolEntries,
  type NumberPyramidProblemPoolEntry,
  toNumberPyramidPooledProblem,
  toNumberPyramidPoolIdentity,
} from "@/games/number-pyramid/problem/problem-pool";
import { canSelectNumberPyramidProblemById } from "@/games/number-pyramid/problem-selection";
import type { NumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import {
  createProblemSeededRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";
import { countOccurrences } from "../toolkit/counts";
import { appendJsonLines, resumeJsonLines } from "../toolkit/jsonl";
import { readToolOptions } from "../toolkit/options";
import { formatPoolJson } from "../toolkit/pool-json";
import { nearestQuantile, sortAscending } from "../toolkit/statistics";
import { defineWorkers, isWorkerProcess } from "../toolkit/workers";

const defaultJobCount = 1;
const defaultCount = 500;
/** `--count` を付けないときの、レベルごとの件数。レベル 2 は、似た問題を除くと 500 問は作れない。 */
const fullLevelCounts = {
  "1": defaultCount,
  "2": 250,
  "3": defaultCount,
  "4": defaultCount,
  "5": defaultCount,
} as const satisfies Record<NumberPyramidDifficulty, number>;
const candidatesPerBatch = 64;
const answersPerBatch = 64;
const levelIds = difficultyLevels.map(({ id }) => id);

const usage = `Usage: bun run --cwd problem-pools generate number-pyramid [options]

レベルと下の段のマスの数ごとに、そのレベルに分類された問題を集め、似た問題（答えが同じ・見た目が近い・考え始める盤の
形が同じ問題が多い）を除いて、決めた件数まで採る。レベルの中は、大きさと盤の形が固まらないように並べる。
レベル 2・3 と、レベル 4 の下の段5マスは、全部の問題を書き出してから選び、ほかは候補を番号順に作る。
レベル 4 の下の段5マスが足りない分は、下の段6マスで採る。ほかに足りない所があれば、採れた分を書き出して、終了コード 1 で終わる。

Options:
  --jobs <n>      候補を作る・問題を確かめる子プロセスの数。結果は数に依らない (default: ${defaultJobCount})
  --count <n>     レベルごとの件数。レベル 2 だけは、その ${fullLevelCounts["2"] / defaultCount} 倍にする。減らすと、書き出す答えの数も同じ割合で
                  減らす (default: ${defaultCount})
  --candidates <n> 番号順に作る候補を、レベルと大きさごとに調べる数の上限。届いたら、採れた分を書き出す
  --cache <file>  調べた候補の記録（1候補1行の JSON）。あれば読み、無い候補だけを調べて書き足すので、
                  途中で止めても同じコマンドで続きから作れる。今より緩い分類で作った記録は、分類し直して
                  使えるものを使う
  --out <file>    書き出す問題集 (default: 同梱の problem-pool.json)
  --verify        生成せず、同梱の問題集の全問を、見えている数だけから解き直して答えが1つか数え、分類と作業の量を
                  測り直す。件数・並び・似た問題の規則は、問題集の全問の組から数え直す`;

const options = readToolOptions(usage, {
  values: ["jobs", "count", "candidates", "cache", "out"],
  flags: ["verify"],
});

/** 全件の生成に対する、件数の割合。 */
const countRatio =
  options.readPositiveInteger("count", defaultCount) / defaultCount;

function getLevelCount(level: NumberPyramidDifficulty): number {
  return Math.round(fullLevelCounts[level] * countRatio);
}

const defaultOutputPath = new URL(
  "../../frontend/src/games/number-pyramid/problem/problem-pool.json",
  import.meta.url,
);

type PoolSource = {
  level: NumberPyramidDifficulty;
  baseSize: NumberPyramidBaseSize;
  /** レベルの件数のうち、この大きさの割合。 */
  share: number;
  /** `share` の件数のうち、考え始める盤の形が同じ問題の上限の割合。 */
  positionShare: number;
  /** `share` の件数に足りなければ、採れた数までにして、残りを同じレベルの次の大きさで採る。 */
  fallsShort?: true;
  /** `enumerate` は全部書き出してから選び、`search` は候補を番号順に作る。 */
  method: "enumerate" | "search";
};

/** 作れる答えが少ないものから採る。 */
const poolSources: readonly PoolSource[] = [
  {
    level: "4",
    baseSize: 5,
    share: 0.2,
    positionShare: 0.1,
    fallsShort: true,
    method: "enumerate",
  },
  {
    level: "2",
    baseSize: 5,
    share: 1,
    positionShare: 0.1,
    method: "enumerate",
  },
  { level: "1", baseSize: 5, share: 0.5, positionShare: 0.1, method: "search" },
  { level: "1", baseSize: 4, share: 0.5, positionShare: 0.1, method: "search" },
  {
    level: "3",
    baseSize: 5,
    share: 1,
    positionShare: 0.05,
    method: "enumerate",
  },
  {
    level: "4",
    baseSize: 6,
    share: 0.8,
    positionShare: 0.05,
    method: "search",
  },
  { level: "5", baseSize: 6, share: 1, positionShare: 0.05, method: "search" },
];

function getSourceCount({ level, share }: PoolSource): number {
  return Math.round(getLevelCount(level) * share);
}

function getPositionLimit(source: PoolSource): number {
  return Math.max(1, Math.floor(getSourceCount(source) * source.positionShare));
}

/** 作り方か分類が変われば、古い記録を使わない。 */
const recordVersion = `${NUMBER_PYRAMID_GENERATOR_VERSION}/${NUMBER_PYRAMID_DIFFICULTY_MODEL_VERSION}`;

/** 今の分類を通る問題を、同じレベルで全部含む分類の版。後ろほど新しい。この版の書き出しは、分類し直すだけで使う。 */
const looserRecordVersions: readonly string[] = [
  "1/reading-v2",
  "1/reading-v3",
];

/**
 * 上の版のうち、候補の探し方も今と同じ版。見つからなかった候補は今も見つからず、
 * 見つかった候補は、分類し直して通れば今も同じ結果になる。
 */
const sameSearchRecordVersions: readonly string[] = ["1/reading-v3"];

type CandidateRecord = {
  version: string;
  key: string;
  /** 狙ったレベルに届かなかったら `null`。 */
  candidate: NumberPyramidCandidate | null;
  milliseconds: number;
};

type EnumerationRecord = {
  version: string;
  /** 下の段の答えの数字。 */
  key: string;
  problems: readonly EnumeratedNumberPyramidProblem[];
  milliseconds: number;
};

type PoolRecord = CandidateRecord | EnumerationRecord;

function getCandidateKey({
  difficulty,
  baseSize,
  index,
}: NumberPyramidCandidateKey): string {
  return `${difficulty}-${baseSize}-${index}`;
}

function isClassifiedAs(
  difficulty: NumberPyramidDifficulty,
  { baseValues, clueCellIndices }: NumberPyramidCandidate,
): boolean {
  const assessment = classifyNumberPyramidReading(
    showNumberPyramidClues(
      {
        baseSize: baseValues.length,
        cells: stackNumberPyramidBase(baseValues),
      },
      new Set(clueCellIndices),
    ),
  );
  return (
    assessment.status === "classified" && assessment.difficulty === difficulty
  );
}

type CandidateJob = {
  key: NumberPyramidCandidateKey;
  /** 探し方が同じ、緩い分類で見つかっていた候補。 */
  looserCandidate: NumberPyramidCandidate | null;
};

function examineCandidate({
  key,
  looserCandidate,
}: CandidateJob): CandidateRecord {
  const startedAt = performance.now();
  return {
    version: recordVersion,
    key: getCandidateKey(key),
    candidate:
      looserCandidate !== null &&
      isClassifiedAs(key.difficulty, looserCandidate)
        ? looserCandidate
        : generateNumberPyramidCandidate(key),
    milliseconds: performance.now() - startedAt,
  };
}

type EnumerationJob = {
  baseValues: readonly number[];
  /** 緩い分類で書き出してあった問題。無ければ、全部の組から書き出す。 */
  looserProblems: readonly EnumeratedNumberPyramidProblem[] | null;
};

function enumerateAnswer({
  baseValues,
  looserProblems,
}: EnumerationJob): EnumerationRecord {
  const startedAt = performance.now();
  return {
    version: recordVersion,
    key: baseValues.join(""),
    problems:
      looserProblems?.filter(({ difficulty, clueCellIndices }) =>
        isClassifiedAs(difficulty, { baseValues, clueCellIndices }),
      ) ?? enumerateNumberPyramidProblems(baseValues),
    milliseconds: performance.now() - startedAt,
  };
}

function toEntry(
  encodedProblem: string,
  clues: NumberPyramidBoard,
): NumberPyramidProblemPoolEntry {
  const analysis = analyzeNumberPyramidReading(clues);
  if (analysis.status !== "analyzed") {
    throw new Error(`${encodedProblem} cannot be read`);
  }
  const { readingCount, sumCount, enteredCellCount, keyPressCount } =
    measureNumberPyramidWorkload(clues, analysis.reading);
  return [
    encodedProblem,
    readingCount,
    sumCount,
    enteredCellCount,
    keyPressCount,
  ];
}

function createEntry(
  candidate: NumberPyramidCandidate,
): NumberPyramidProblemPoolEntry {
  const { baseValues, clueCellIndices } = candidate;
  return toEntry(
    `${baseValues.join("")}:${clueCellIndices.join(",")}`,
    showNumberPyramidClues(
      {
        baseSize: baseValues.length,
        cells: stackNumberPyramidBase(baseValues),
      },
      new Set(clueCellIndices),
    ),
  );
}

type PoolPosition = {
  level: NumberPyramidDifficulty;
  entry: NumberPyramidProblemPoolEntry;
};

type EntryVerification = PoolPosition & { problems: string[] };

function verifyEntry({ level, entry }: PoolPosition): EntryVerification {
  const problems: string[] = [];
  const { clues } = toNumberPyramidPooledProblem(entry).problem;
  const answers = listNumberPyramidAnswers(clues, 2);
  if (answers.length !== 1) {
    problems.push(`${answers.length} or more answers`);
  }
  if (answers[0]?.join("") !== entry[0].split(":")[0]) {
    problems.push("the answer is not the encoded one");
  }
  const assessment = assessNumberPyramidDifficulty(clues);
  if (assessment.status !== "classified" || assessment.difficulty !== level) {
    problems.push(`assessed as ${JSON.stringify(assessment)}`);
  } else if (
    JSON.stringify(toEntry(entry[0], clues)) !== JSON.stringify(entry)
  ) {
    problems.push("workload differs");
  }
  return { level, entry, problems };
}

const workers = defineWorkers(import.meta.url, {
  examineCandidate,
  enumerateAnswer,
  verifyEntry,
});

/** 調べた記録をファイルに書き足しながら、無い分だけを調べる。 */
function createRecordBook(path: string | undefined, jobCount: number) {
  const pastRecords =
    path === undefined ? [] : resumeJsonLines<PoolRecord>(path);
  const sameSearchRecords = pastRecords.filter(
    (record): record is CandidateRecord =>
      "candidate" in record &&
      sameSearchRecordVersions.includes(record.version),
  );
  const records = new Map<string, PoolRecord>(
    [
      ...sameSearchRecords.filter(({ candidate }) => candidate === null),
      ...pastRecords.filter(({ version }) => version === recordVersion),
    ].map((record) => [record.key, record]),
  );
  const looserCandidates = new Map(
    sameSearchRecords.map(({ key, candidate }) => [key, candidate]),
  );
  // 同じ答えの書き出しがいくつもあれば、外れた問題の少ない、新しい版を使う。
  const looserProblems = new Map(
    looserRecordVersions.flatMap((version) =>
      pastRecords.flatMap((record) =>
        record.version === version && "problems" in record
          ? [[record.key, record.problems] as const]
          : [],
      ),
    ),
  );

  async function examine<Job, Examined extends PoolRecord>(
    jobs: readonly Job[],
    getKey: (job: Job) => string,
    run: (missing: readonly Job[], jobCount: number) => Promise<Examined[]>,
  ): Promise<Examined[]> {
    const added = await run(
      jobs.filter((job) => !records.has(getKey(job))),
      jobCount,
    );
    for (const record of added) {
      records.set(record.key, record);
    }
    if (path !== undefined && added.length > 0) {
      appendJsonLines(path, added);
    }
    return jobs.map((job) => records.get(getKey(job)) as Examined);
  }

  return {
    examine,
    findLooserCandidate: (key: string) => looserCandidates.get(key) ?? null,
    findLooserProblems: (key: string) => looserProblems.get(key) ?? null,
  };
}

type RecordBook = ReturnType<typeof createRecordBook>;

function sumSeconds(records: readonly PoolRecord[]): number {
  return (
    records.reduce((sum, { milliseconds }) => sum + milliseconds, 0) / 1000
  );
}

function formatCounts(values: Iterable<string>): string {
  return countOccurrences(values)
    .map(([value, count]) => `${value} ${count}`)
    .join("・");
}

function pickPercentile(values: readonly number[], ratio: number): number {
  return nearestQuantile(sortAscending(values), ratio);
}

/** 下の段5マスの問題を、答えごとに全部書き出す。 */
async function enumerateProblems({
  examine,
  findLooserProblems,
}: RecordBook): Promise<NumberPyramidPoolProblem[]> {
  const allAnswers = shuffleProblemValues(
    listNumberPyramidAnswersUpToMirror(5),
    createProblemSeededRandom("number-pyramid-enumeration"),
  );
  const answers = allAnswers.slice(
    0,
    Math.ceil(allAnswers.length * countRatio),
  );
  const records: EnumerationRecord[] = [];
  for (let first = 0; first < answers.length; first += answersPerBatch) {
    records.push(
      ...(await examine(
        answers.slice(first, first + answersPerBatch).map((baseValues) => ({
          baseValues,
          looserProblems: findLooserProblems(baseValues.join("")),
        })),
        ({ baseValues }) => baseValues.join(""),
        (missing, jobCount) =>
          workers.runInProcesses("enumerateAnswer", missing, jobCount),
      )),
    );
    console.error(`下の段5の書き出し: ${records.length} / ${answers.length}`);
  }
  const problems = records.flatMap(({ key, problems: found }) =>
    found.map(({ difficulty, clueCellIndices }) => ({
      difficulty,
      candidate: { baseValues: Array.from(key, Number), clueCellIndices },
    })),
  );
  console.log(
    `下の段5の書き出し: 答え ${records.length} / ${allAnswers.length}、問題 ${formatCounts(problems.map(({ difficulty }) => `L${difficulty}`))}、計 ${sumSeconds(records).toFixed(0)} 秒`,
  );
  const enumeratedLevels = poolSources
    .filter(({ method }) => method === "enumerate")
    .map(({ level }) => level);
  return problems
    .filter(({ difficulty }) => enumeratedLevels.includes(difficulty))
    .map(({ difficulty, candidate }) =>
      describeNumberPyramidPoolProblem(difficulty, candidate),
    );
}

/** 固定の種で混ぜ、レベル 2 では、全部の中で珍しい盤の形から順にする。 */
function orderEnumerated(
  level: NumberPyramidDifficulty,
  enumerated: readonly NumberPyramidPoolProblem[],
): NumberPyramidPoolProblem[] {
  const shuffled = shuffleProblemValues(
    enumerated.filter(({ difficulty }) => difficulty === level),
    createProblemSeededRandom(`number-pyramid-enumerated-${level}`),
  );
  if (level !== "2") {
    return shuffled;
  }
  const groups = Map.groupBy(shuffled, ({ position }) => position);
  return shuffled.sort(
    (left, right) =>
      groups.get(left.position)!.length - groups.get(right.position)!.length,
  );
}

/** 書き出しでは下の段の左端がいつも右端より小さいので、半分を裏返し、端の大小が答えの手がかりにならないようにする。 */
function mirrorHalf(
  level: NumberPyramidDifficulty,
  problems: readonly NumberPyramidPoolProblem[],
): NumberPyramidPoolProblem[] {
  const mirrored = new Set(
    shuffleProblemValues(
      problems,
      createProblemSeededRandom(`number-pyramid-mirror-${level}`),
    ).slice(0, Math.floor(problems.length / 2)),
  );
  return problems.map((problem) =>
    mirrored.has(problem)
      ? describeNumberPyramidPoolProblem(
          level,
          mirrorNumberPyramidCandidate(problem.candidate),
        )
      : problem,
  );
}

/** 先の大きさで足りなかった分を足した件数。 */
function countWanted(
  source: PoolSource,
  accepted: readonly NumberPyramidPoolProblem[],
): number {
  const shortCount = poolSources
    .filter(
      ({ level, fallsShort }) =>
        fallsShort && level === source.level && !source.fallsShort,
    )
    .reduce(
      (sum, short) =>
        sum +
        getSourceCount(short) -
        accepted.filter((problem) => isFromSource(problem, short)).length,
      0,
    );
  return getSourceCount(source) + shortCount;
}

function isFromSource(
  { difficulty, candidate }: NumberPyramidPoolProblem,
  { level, baseSize }: PoolSource,
): boolean {
  return difficulty === level && candidate.baseValues.length === baseSize;
}

/** 似た問題を除きながら、件数まで採る。 */
function createSelection(
  source: PoolSource,
  accepted: NumberPyramidPoolProblem[],
) {
  const count = countWanted(source, accepted);
  const positionLimit = getPositionLimit(source);
  const label = `L${source.level} 下の段${source.baseSize}`;
  const taken: NumberPyramidPoolProblem[] = [];
  const decisions: NumberPyramidPoolDecision[] = [];
  return {
    isFull: () => taken.length === count,
    consider(problem: NumberPyramidPoolProblem): void {
      const decision = judgeNumberPyramidPoolProblem(
        problem,
        accepted,
        positionLimit,
      );
      decisions.push(decision);
      if (decision === "accept") {
        accepted.push(problem);
        taken.push(problem);
      }
    },
    getProgress: () => `${label}: ${taken.length} / ${count}`,
    finish(): NumberPyramidPoolProblem[] {
      if (taken.length < count && !source.fallsShort) {
        console.error(`${label}: ${count - taken.length} 問足りない`);
        process.exitCode = 1;
      }
      console.log(
        `${label}: ${taken.length} 問（${formatCounts(decisions)}）、盤の形 ${new Set(taken.map(({ position }) => position)).size} 種類（1種類 ${positionLimit} 問まで）`,
      );
      return taken;
    },
  };
}

function printSearch(records: readonly CandidateRecord[], count: number): void {
  const hitCount = records.filter(({ candidate }) => candidate).length;
  const times = records.map(({ milliseconds }) => milliseconds);
  console.log(
    `  当たり ${hitCount} / ${records.length}（${(hitCount / records.length).toFixed(3)}）、1候補 p50 ${pickPercentile(times, 0.5).toFixed(0)} / p95 ${pickPercentile(times, 0.95).toFixed(0)} ms、採った1問あたり ${(sumSeconds(records) / count).toFixed(2)} 秒`,
  );
}

async function collectBySearch(
  source: PoolSource,
  accepted: NumberPyramidPoolProblem[],
  { examine, findLooserCandidate }: RecordBook,
): Promise<NumberPyramidPoolProblem[]> {
  const { level, baseSize } = source;
  const selection = createSelection(source, accepted);
  const examined: CandidateRecord[] = [];
  const candidateLimit = options.readPositiveInteger(
    "candidates",
    Number.POSITIVE_INFINITY,
  );
  for (
    let first = 0;
    !selection.isFull() && first < candidateLimit;
    first += candidatesPerBatch
  ) {
    const jobs = Array.from({ length: candidatesPerBatch }, (_, order) => {
      const key = { difficulty: level, baseSize, index: first + order };
      return {
        key,
        looserCandidate: findLooserCandidate(getCandidateKey(key)),
      };
    });
    const records = await examine(
      jobs,
      ({ key }) => getCandidateKey(key),
      (missing, jobCount) =>
        workers.runInProcesses("examineCandidate", missing, jobCount),
    );
    for (const record of records) {
      if (selection.isFull()) {
        break;
      }
      examined.push(record);
      if (record.candidate) {
        selection.consider(
          describeNumberPyramidPoolProblem(level, record.candidate),
        );
      }
    }
    console.error(selection.getProgress());
  }
  const taken = selection.finish();
  printSearch(examined, taken.length);
  return taken;
}

function collectFromEnumerated(
  source: PoolSource,
  accepted: NumberPyramidPoolProblem[],
  enumerated: readonly NumberPyramidPoolProblem[],
): NumberPyramidPoolProblem[] {
  const selection = createSelection(source, accepted);
  for (const problem of orderEnumerated(source.level, enumerated)) {
    if (selection.isFull()) {
      break;
    }
    selection.consider(problem);
  }
  return mirrorHalf(source.level, selection.finish());
}

async function generatePool(): Promise<void> {
  const recordBook = createRecordBook(
    options.read("cache"),
    options.readPositiveInteger("jobs", defaultJobCount),
  );
  const enumerated = await enumerateProblems(recordBook);
  const accepted: NumberPyramidPoolProblem[] = [];
  const collected: NumberPyramidPoolProblem[] = [];
  for (const source of poolSources) {
    collected.push(
      ...(source.method === "enumerate"
        ? collectFromEnumerated(source, accepted, enumerated)
        : await collectBySearch(source, accepted, recordBook)),
    );
  }
  const levels = Object.fromEntries(
    levelIds.map((id) => [
      id,
      arrangeNumberPyramidLevel(
        collected.filter(({ difficulty }) => difficulty === id),
      ).map(({ candidate }) => createEntry(candidate)),
    ]),
  ) as Record<NumberPyramidDifficulty, NumberPyramidProblemPoolEntry[]>;
  writeFileSync(
    options.read("out") ?? defaultOutputPath,
    formatPoolJson(
      {
        generatorVersion: NUMBER_PYRAMID_GENERATOR_VERSION,
        difficultyModelVersion: NUMBER_PYRAMID_DIFFICULTY_MODEL_VERSION,
      },
      levels,
    ),
  );
}

/** 採るときの規則の関数を通さず、始めに見えている数から調べ直した1問。 */
type PooledFace = {
  level: NumberPyramidDifficulty;
  encodedProblem: string;
  baseSize: number;
  baseValues: string;
  clueCount: number;
  cells: readonly (number | null)[];
  /** `cells` を左右に裏返したもの。 */
  mirroredCells: readonly (number | null)[];
  /** 足し引きだけを使う読みで埋まる位置。左右の裏返しは同じ値になる。 */
  position: string;
};

function toPooledFace({ level, entry }: PoolPosition): PooledFace {
  const { clues } = toNumberPyramidPooledProblem(entry).problem;
  const { baseSize, cells } = clues;
  const opened = readNumberPyramid(clues, "sums", numberPyramidReadingLimits);

  function mirrorRows<T>(values: readonly T[]): T[] {
    return Array.from({ length: baseSize }, (_, row) => {
      const start = row * baseSize - (row * (row - 1)) / 2;
      return values.slice(start, start + baseSize - row).toReversed();
    }).flat();
  }

  const marks = opened.cells.map((value) => (value === null ? "." : "#"));
  const [position] = [marks, mirrorRows(marks)]
    .map((side) => side.join(""))
    .sort();
  return {
    level,
    encodedProblem: entry[0],
    baseSize,
    baseValues: entry[0].split(":")[0]!,
    clueCount: cells.filter((value) => value !== null).length,
    cells,
    mirroredCells: mirrorRows(cells),
    position: position!,
  };
}

/** 無作為に作った答えでも、左端が右端より小さい割合は、標準偏差の3倍くらいまで半分から外れる。 */
function getOrientationTolerance({ method }: PoolSource, count: number) {
  return method === "enumerate" ? 0.5 : 3 * Math.sqrt(count / 4);
}

function verifySource(
  source: PoolSource,
  faces: readonly PooledFace[],
): string[] {
  const label = `L${source.level} 下の段${source.baseSize}`;
  const problems = [...Map.groupBy(faces, ({ position }) => position)]
    .filter(([, group]) => group.length > getPositionLimit(source))
    .map(
      ([position, group]) =>
        `${label}: ${group.length} problems open as ${position}`,
    );
  if (source.fallsShort && faces.length > getSourceCount(source)) {
    problems.push(`${label}: ${faces.length} problems`);
  }
  const risingCount = faces.filter(
    ({ baseValues }) => baseValues.at(0)! < baseValues.at(-1)!,
  ).length;
  if (
    Math.abs(risingCount - faces.length / 2) >
    getOrientationTolerance(source, faces.length)
  ) {
    problems.push(
      `${label}: the left end is smaller in ${risingCount} / ${faces.length} answers`,
    );
  }
  return problems;
}

/** 足りなくてよい大きさがあるレベルは合計だけを、ほかは大きさごとに数える。 */
function listCountMismatches(
  level: NumberPyramidDifficulty,
  sizes: readonly number[],
): string[] {
  const sources = poolSources.filter((source) => source.level === level);
  const mismatches = sources.some(({ fallsShort }) => fallsShort)
    ? []
    : sources.flatMap((source) => {
        const count = sizes.filter((size) => size === source.baseSize).length;
        return count === getSourceCount(source)
          ? []
          : [`L${level} 下の段${source.baseSize}: ${count} problems`];
      });
  return sizes.length === getLevelCount(level)
    ? mismatches
    : [...mismatches, `L${level}: ${sizes.length} problems`];
}

function verifyOrder(
  level: NumberPyramidDifficulty,
  faces: readonly PooledFace[],
): string[] {
  const sizes = faces.map(({ baseSize }) => baseSize);
  const interleaved = interleaveNumberPyramidSizes(sizes, (size) => size);
  return [
    ...listCountMismatches(level, sizes),
    ...(interleaved.join() === sizes.join()
      ? []
      : [`L${level}: sizes are not interleaved`]),
    ...faces.flatMap((face, index) => {
      const previous = faces[index - 1];
      return previous?.baseSize === face.baseSize &&
        previous.position === face.position
        ? [
            `same position in a row: ${previous.encodedProblem} / ${face.encodedProblem}`,
          ]
        : [];
    }),
  ];
}

function countSharedNumbers(
  first: readonly (number | null)[],
  second: readonly (number | null)[],
): number {
  return first.filter(
    (value, cellIndex) => value !== null && value === second[cellIndex],
  ).length;
}

/** 大きさが同じ全部の組を、レベルをまたいで比べる。 */
function verifySimilarity(faces: readonly PooledFace[]): string[] {
  return faces.flatMap((face, index) => {
    const mirroredBase = Array.from(face.baseValues).reverse().join("");
    return faces
      .slice(index + 1)
      .filter(({ baseSize }) => baseSize === face.baseSize)
      .flatMap((other) => {
        const pair = `${face.encodedProblem} / ${other.encodedProblem}`;
        if ([face.baseValues, mirroredBase].includes(other.baseValues)) {
          return [`same answer: ${pair}`];
        }
        const sharedCount = Math.max(
          countSharedNumbers(face.cells, other.cells),
          countSharedNumbers(face.cells, other.mirroredCells),
        );
        return sharedCount * 2 > Math.max(face.clueCount, other.clueCount)
          ? [`near: ${pair}`]
          : [];
      });
  });
}

function verifySelection({ level, entry }: PoolPosition): string[] {
  const problemId = createProblemId(toNumberPyramidPoolIdentity(entry));
  return canSelectNumberPyramidProblemById(level, problemId)
    ? []
    : [`${entry[0]}: cannot be selected by problem ID`];
}

async function verifyPool(): Promise<void> {
  const startedAt = performance.now();
  const positions = levelIds.flatMap((level) =>
    listNumberPyramidPoolEntries(level).map((entry) => ({ level, entry })),
  );
  const verifications = await workers.runInProcesses(
    "verifyEntry",
    positions,
    options.readPositiveInteger("jobs", defaultJobCount),
  );
  const faces = positions.map(toPooledFace);
  const mismatches = [
    ...verifications.flatMap(({ level, entry, problems }) =>
      problems.map((problem) => `L${level} ${entry[0]}: ${problem}`),
    ),
    ...poolSources.flatMap((source) =>
      verifySource(
        source,
        faces.filter(
          ({ level, baseSize }) =>
            level === source.level && baseSize === source.baseSize,
        ),
      ),
    ),
    ...levelIds.flatMap((id) =>
      verifyOrder(
        id,
        faces.filter(({ level }) => level === id),
      ),
    ),
    ...verifySimilarity(faces),
    ...positions.flatMap(verifySelection),
  ];
  for (const mismatch of mismatches) {
    console.error(mismatch);
  }
  const restoreTimes = positions.map(({ entry }) => {
    const restoredAt = performance.now();
    toNumberPyramidPooledProblem(entry);
    return performance.now() - restoredAt;
  });
  const json = readFileSync(defaultOutputPath);
  console.log(
    [
      `${verifications.length} 問を確かめた。不一致 ${mismatches.length} 件`,
      `壁時計 ${((performance.now() - startedAt) / 1000).toFixed(0)} 秒、JSON ${json.length} B（gzip ${gzipSync(json, { level: 9 }).length} B）`,
      `1問を復元する時間 p50 ${pickPercentile(restoreTimes, 0.5).toFixed(3)} / p99 ${pickPercentile(restoreTimes, 0.99).toFixed(3)} ms`,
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
