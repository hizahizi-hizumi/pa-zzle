import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { difficultyLevels, parseDifficultyLevel } from "@/games/difficulty";
import {
  assessShuttleParkingDifficulty,
  SHUTTLE_PARKING_DIFFICULTY_MODEL_VERSION,
  type ShuttleParkingDifficulty,
  shuttleParkingDifficultyCriteria,
} from "@/games/shuttle-parking/difficulty";
import { analyzeShuttleParkingDifficulty } from "@/games/shuttle-parking/problem/difficulty-analysis";
import {
  countSharedShuttleParkingCars,
  createShuttleParkingPlayKey,
  createShuttleParkingVisualKey,
} from "@/games/shuttle-parking/problem/generation/duplicates";
import { isNaturalPlayOftenCleared } from "@/games/shuttle-parking/problem/generation/natural-play-sample";
import { isShuttleParkingPresentable } from "@/games/shuttle-parking/problem/generation/presentation";
import { generateShuttleParkingProblem } from "@/games/shuttle-parking/problem/generator";
import {
  createShuttleParkingProblemIdentity,
  createShuttleParkingProblemSeed,
  restoreShuttleParkingProblem,
  SHUTTLE_PARKING_GENERATOR_VERSION,
  type ShuttleParkingProblem,
} from "@/games/shuttle-parking/problem/problem";
import type { ShuttleParkingProblemPool } from "@/games/shuttle-parking/problem/problem-pool";
import { appendJsonLines, resumeJsonLines } from "../toolkit/jsonl";
import { readToolOptions } from "../toolkit/options";
import { defineWorkers, isWorkerProcess } from "../toolkit/workers";

/** 版を変えた後に、前の版で調べた候補を使わないよう、版ごとに分ける。 */
const defaultCacheDirectory = path.join(
  tmpdir(),
  `shuttle-parking-pool-cache-${SHUTTLE_PARKING_GENERATOR_VERSION}-${SHUTTLE_PARKING_DIFFICULTY_MODEL_VERSION}`,
);
const outputPath = new URL(
  "../../frontend/src/games/shuttle-parking/problem/problem-pool.json",
  import.meta.url,
).pathname;

const usage = `Usage: bun run --cwd problem-pools generate shuttle-parking [options]

レベルごとに候補を番号順に作り、レベルの規模と手詰まりになる割合の範囲に入った問題を、番号順に採って問題集を書く。
盤面を回す・色を塗り替えると同じになる問題、解き味が同じ問題、同じレベルの採った問題と車の半分以上を同じ場所に持つ問題は採らない。
採る問題は、並列数にも止めた時点にも左右されない。止めても、同じ --cache で流し直せば続きから作る。
生成器・判定を変えたら、別の --cache を使う。

Options:
  --per-level <n>  各レベルの問題数 (default: 500)
  --level <1-5>    このレベルの候補だけを作り、問題集は書かない
  --cache <dir>    調べ終えた候補の置き場所 (default: ${defaultCacheDirectory})
  --jobs <n>       並列数 (default: 4)
  --batch <n>      1回に調べる候補の数 (default: 5000)。続きから作るときは変えない
  --verify         問題集を書かず、今の全問を調べ直す`;

const options = readToolOptions(usage, {
  values: ["cache", "jobs", "batch", "per-level", "level"],
  flags: ["verify"],
});

type Candidate = { seed: string };
type Batch = { first: number; count: number; candidates: Candidate[] };

function restoreProblem(seed: string, size: number): ShuttleParkingProblem {
  return restoreShuttleParkingProblem({
    generatorVersion: SHUTTLE_PARKING_GENERATOR_VERSION,
    seed,
    conditions: { size },
  }).problem;
}

function isOfferable(
  problem: ShuttleParkingProblem,
  level: ShuttleParkingDifficulty,
): boolean {
  if (!isShuttleParkingPresentable(problem)) return false;
  const assessment = assessShuttleParkingDifficulty(
    problem,
    analyzeShuttleParkingDifficulty(problem),
  );
  return assessment.status === "classified" && assessment.difficulty === level;
}

function analyzeBatch({
  level,
  first,
  count,
}: {
  level: ShuttleParkingDifficulty;
  first: number;
  count: number;
}): Batch {
  const { generationProfile } = shuttleParkingDifficultyCriteria[level];
  const candidates: Candidate[] = [];
  for (let index = first; index < first + count; index += 1) {
    const generationSeed = `shuttle-parking:${level}:${index}`;
    const problem = generateShuttleParkingProblem(
      generationProfile,
      generationSeed,
    );
    if (
      !problem ||
      (level === "5" && isNaturalPlayOftenCleared(problem, generationSeed)) ||
      !isOfferable(problem, level)
    ) {
      continue;
    }
    candidates.push({ seed: createShuttleParkingProblemSeed(problem) });
  }
  return { first, count, candidates };
}

const workers = defineWorkers(import.meta.url, { analyzeBatch });

/** 調べ終えた順によらず同じ問題を採るよう、候補の番号順に採る。 */
class Selection {
  readonly level: ShuttleParkingDifficulty;
  readonly seeds: string[] = [];
  /** ここより前の番号は、抜けなく調べ終えている。 */
  analyzedEnd = 0;
  readonly #pending = new Map<number, Batch>();
  readonly #problems: ShuttleParkingProblem[] = [];
  readonly #keys = new Set<string>();

  constructor(level: ShuttleParkingDifficulty) {
    this.level = level;
  }

  add(batch: Batch): void {
    this.#pending.set(batch.first, batch);
    for (;;) {
      const next = this.#pending.get(this.analyzedEnd);
      if (!next) return;
      this.#pending.delete(next.first);
      this.analyzedEnd += next.count;
      for (const { seed } of next.candidates) this.#accept(seed);
    }
  }

  has(first: number): boolean {
    return first < this.analyzedEnd || this.#pending.has(first);
  }

  #accept(seed: string): void {
    const { size } =
      shuttleParkingDifficultyCriteria[this.level].generationProfile;
    const problem = restoreProblem(seed, size);
    const keys = [
      createShuttleParkingVisualKey(problem),
      createShuttleParkingPlayKey(problem),
    ];
    if (
      keys.some((key) => this.#keys.has(key)) ||
      this.#problems.some((other) => isSimilar(problem, other))
    ) {
      return;
    }
    for (const key of keys) this.#keys.add(key);
    this.#problems.push(problem);
    this.seeds.push(seed);
  }
}

function isSimilar(
  problem: ShuttleParkingProblem,
  other: ShuttleParkingProblem,
): boolean {
  const fewerCars = Math.min(problem.lot.cars.length, other.lot.cars.length);
  return countSharedShuttleParkingCars(problem, other) * 2 >= fewerCars;
}

async function collect(
  level: ShuttleParkingDifficulty,
  perLevel: number,
): Promise<readonly string[]> {
  const directory = options.read("cache") ?? defaultCacheDirectory;
  const jobs = options.readPositiveInteger("jobs", 4);
  const count = options.readPositiveInteger("batch", 5_000);
  mkdirSync(directory, { recursive: true });
  const cacheFile = path.join(directory, `level-${level}.jsonl`);
  const selection = new Selection(level);
  for (const batch of resumeJsonLines<Batch>(cacheFile)) {
    selection.add(batch);
  }
  let next = selection.analyzedEnd;
  async function work(): Promise<void> {
    while (selection.seeds.length < perLevel) {
      while (selection.has(next)) next += count;
      const first = next;
      next += count;
      const batch = await workers.run("analyzeBatch", { level, first, count });
      appendJsonLines(cacheFile, [batch]);
      selection.add(batch);
      console.error(
        `level ${level}: ${selection.seeds.length}/${perLevel} (候補 ${selection.analyzedEnd})`,
      );
    }
  }
  await Promise.all(Array.from({ length: jobs }, work));
  return selection.seeds.slice(0, perLevel);
}

async function generate(): Promise<void> {
  const perLevel = options.readPositiveInteger("per-level", 500);
  if (options.has("level")) {
    const onlyLevel = parseDifficultyLevel(options.read("level"));
    if (!onlyLevel) throw new Error("--level must be 1 to 5");
    await collect(onlyLevel, perLevel);
    return;
  }
  const levels = {} as Record<ShuttleParkingDifficulty, readonly string[]>;
  for (const { id } of difficultyLevels) {
    levels[id] = await collect(id, perLevel);
  }
  const pool: ShuttleParkingProblemPool = {
    generatorVersion: SHUTTLE_PARKING_GENERATOR_VERSION,
    difficultyModelVersion: SHUTTLE_PARKING_DIFFICULTY_MODEL_VERSION,
    levels,
  };
  writeFileSync(outputPath, `${JSON.stringify(pool)}\n`);
}

function verify(): void {
  const pool = JSON.parse(
    readFileSync(outputPath, "utf8"),
  ) as ShuttleParkingProblemPool;
  if (
    pool.generatorVersion !== SHUTTLE_PARKING_GENERATOR_VERSION ||
    pool.difficultyModelVersion !== SHUTTLE_PARKING_DIFFICULTY_MODEL_VERSION
  ) {
    throw new Error("The pool was made by another version");
  }
  for (const { id } of difficultyLevels) {
    const { size } = shuttleParkingDifficultyCriteria[id].generationProfile;
    const problems = pool.levels[id].map((seed) => restoreProblem(seed, size));
    problems.forEach((problem, index) => {
      const { seed } = createShuttleParkingProblemIdentity(problem);
      if (seed !== pool.levels[id][index] || !isOfferable(problem, id)) {
        throw new Error(`Level ${id} problem ${index} is not offerable`);
      }
      if (problems.slice(0, index).some((other) => isSimilar(problem, other))) {
        throw new Error(`Level ${id} problem ${index} is similar to another`);
      }
    });
    for (const createKey of [
      createShuttleParkingVisualKey,
      createShuttleParkingPlayKey,
    ]) {
      if (new Set(problems.map(createKey)).size !== problems.length) {
        throw new Error(`Level ${id} has duplicated problems`);
      }
    }
    console.log(`level ${id}: ${problems.length} problems verified`);
  }
}
if (isWorkerProcess()) {
  await workers.serve();
} else if (options.has("verify")) {
  verify();
} else {
  await generate();
}
