import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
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

type Candidate = { seed: string };
type Batch = { first: number; count: number; candidates: Candidate[] };

function readOption(name: string): string | undefined {
  const index = Bun.argv.indexOf(`--${name}`);
  return index < 0 ? undefined : Bun.argv[index + 1];
}

function readPositiveInteger(name: string, fallback: number): number {
  const value = Number(readOption(name) ?? fallback);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`--${name} must be a positive integer`);
  }
  return value;
}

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

function analyzeBatch(
  level: ShuttleParkingDifficulty,
  first: number,
  count: number,
): Batch {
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

async function runWorker(
  level: ShuttleParkingDifficulty,
  first: number,
  count: number,
): Promise<string> {
  const worker = Bun.spawn(
    [
      process.execPath,
      Bun.fileURLToPath(import.meta.url),
      "--worker",
      level,
      String(first),
      String(count),
    ],
    { stdout: "pipe", stderr: "inherit" },
  );
  const output = await new Response(worker.stdout).text();
  if ((await worker.exited) !== 0) throw new Error("Worker failed");
  return output;
}

async function collect(
  level: ShuttleParkingDifficulty,
  perLevel: number,
): Promise<readonly string[]> {
  const directory = readOption("cache") ?? defaultCacheDirectory;
  const jobs = readPositiveInteger("jobs", 4);
  const count = readPositiveInteger("batch", 5_000);
  mkdirSync(directory, { recursive: true });
  const cacheFile = path.join(directory, `level-${level}.jsonl`);
  const selection = new Selection(level);
  if (existsSync(cacheFile)) {
    for (const line of readFileSync(cacheFile, "utf8").split("\n")) {
      if (line) selection.add(JSON.parse(line) as Batch);
    }
  }
  let next = selection.analyzedEnd;
  async function work(): Promise<void> {
    while (selection.seeds.length < perLevel) {
      while (selection.has(next)) next += count;
      const first = next;
      next += count;
      const line = await runWorker(level, first, count);
      appendFileSync(cacheFile, line);
      selection.add(JSON.parse(line) as Batch);
      console.error(
        `level ${level}: ${selection.seeds.length}/${perLevel} (候補 ${selection.analyzedEnd})`,
      );
    }
  }
  await Promise.all(Array.from({ length: jobs }, work));
  return selection.seeds.slice(0, perLevel);
}

async function generate(): Promise<void> {
  const perLevel = readPositiveInteger("per-level", 500);
  if (Bun.argv.includes("--level")) {
    const onlyLevel = parseDifficultyLevel(readOption("level"));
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

if (Bun.argv.includes("--help")) {
  console.log(usage);
} else if (Bun.argv.includes("--worker")) {
  const [level, first, count] = Bun.argv.slice(
    Bun.argv.indexOf("--worker") + 1,
  );
  console.log(
    JSON.stringify(
      analyzeBatch(
        level as ShuttleParkingDifficulty,
        Number(first),
        Number(count),
      ),
    ),
  );
} else if (Bun.argv.includes("--verify")) {
  verify();
} else {
  await generate();
}
