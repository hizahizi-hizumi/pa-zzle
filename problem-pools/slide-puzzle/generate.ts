import { writeFileSync } from "node:fs";
import { difficultyLevels } from "@/games/difficulty";
import {
  assessSlidePuzzleDifficulty,
  type SlidePuzzleDifficulty,
  slidePuzzleDifficultyCriteria,
} from "@/games/slide-puzzle/difficulty";
import { analyzeSlidePuzzleDifficulty } from "@/games/slide-puzzle/problem/difficulty-analysis";
import {
  createSlidePuzzleOptimalMoveCounter,
  type SlidePuzzleOptimalMoveCounter,
} from "@/games/slide-puzzle/problem/generation/optimal-move-count";
import {
  generateSlidePuzzleBoard,
  restoreSlidePuzzleProblem,
} from "@/games/slide-puzzle/problem/generator";
import { SLIDE_PUZZLE_GENERATOR_VERSION } from "@/games/slide-puzzle/problem/problem";
import {
  decodeSlidePuzzlePoolEntry,
  listSlidePuzzlePoolEntries,
  type SlidePuzzleProblemPoolEntry,
} from "@/games/slide-puzzle/problem/problem-pool";
import {
  SLIDE_PUZZLE_BOARD_SIZES,
  type SlidePuzzleBoard,
  type SlidePuzzleBoardSize,
} from "@/games/slide-puzzle/puzzle/state";
import { readToolOptions } from "../toolkit/options";
import { formatPoolJson } from "../toolkit/pool-json";
import { lowerQuantile, sortAscending } from "../toolkit/statistics";
import { defineWorkers, isWorkerProcess } from "../toolkit/workers";

const usage = `Usage: bun run --cwd problem-pools generate slide-puzzle [options]

盤面の大きさと崩す手数の組ごとに候補を番号の順に作り、組を使うレベルの問題がそろったら問題集を書く。

Options:
  --per-level <n>  レベルごとの問題数 (default: 200)
  --budget <n>     組ごとに調べる候補数の上限 (default: 5000)
  --verify         生成せず、同梱の問題集の全問を seed から作り直し、最短手数とレベルを求め直して、問題集と合うかを確かめる。
                   同じ盤面の問題が2つ無いことも確かめる
  --jobs <n>       --verify と一緒に使う。並列ワーカー数 (default: 3)`;

const options = readToolOptions(usage, {
  values: ["per-level", "budget", "jobs"],
  flags: ["verify"],
});

const outputPath = new URL(
  "../../frontend/src/games/slide-puzzle/problem/problem-pool.json",
  import.meta.url,
);
/** 5×5 の長い探索を打ち切り、候補生成が滞らないようにする（難易度再設計調査 §4.3）。 */
const nodeLimitByBoardSize: Record<SlidePuzzleBoardSize, number | undefined> = {
  3: undefined,
  4: 500_000_000,
  5: 300_000_000,
};
// 別の seed から同じ盤面が出て除いた分を補うための余裕。
const duplicateAllowance = 5;

type Candidate = {
  entry: SlidePuzzleProblemPoolEntry;
  boardKey: string;
  level: SlidePuzzleDifficulty;
  detourMoveCount: number;
};

function levelsUsing(
  boardSize: SlidePuzzleBoardSize,
  scrambleLength: number,
): SlidePuzzleDifficulty[] {
  return difficultyLevels
    .map(({ id }) => id)
    .filter(
      (id) =>
        slidePuzzleDifficultyCriteria[id].boardSize === boardSize &&
        slidePuzzleDifficultyCriteria[id].scrambleLengths.some(
          (length) => length === scrambleLength,
        ),
    );
}

function scrambleLengthsFor(boardSize: SlidePuzzleBoardSize): number[] {
  return [
    ...new Set(
      difficultyLevels.flatMap(({ id }) =>
        slidePuzzleDifficultyCriteria[id].boardSize === boardSize
          ? slidePuzzleDifficultyCriteria[id].scrambleLengths
          : [],
      ),
    ),
  ].sort((left, right) => left - right);
}

function median(values: readonly number[]): number {
  return values.length === 0 ? 0 : lowerQuantile(sortAscending(values), 0.5);
}

type PoolEntry = {
  difficulty: SlidePuzzleDifficulty;
  entry: SlidePuzzleProblemPoolEntry;
};

function restoreBoard(entry: SlidePuzzleProblemPoolEntry): SlidePuzzleBoard {
  return restoreSlidePuzzleProblem(decodeSlidePuzzlePoolEntry(entry).identity)
    .problem.initialBoard;
}

const moveCounters = new Map<
  SlidePuzzleBoardSize,
  SlidePuzzleOptimalMoveCounter
>();

/** 盤面の大きさごとの表を作るのが重いので、1つのプロセスで使い回す。 */
function getMoveCounter(
  boardSize: SlidePuzzleBoardSize,
): SlidePuzzleOptimalMoveCounter {
  const counter =
    moveCounters.get(boardSize) ??
    createSlidePuzzleOptimalMoveCounter(boardSize, {
      nodeLimit: nodeLimitByBoardSize[boardSize],
    });
  moveCounters.set(boardSize, counter);
  return counter;
}

/** 問題集と合わない所を返す。 */
function verifyEntry({ difficulty, entry }: PoolEntry): string[] {
  const [seed, boardSize, , recordedMoveCount] = entry;
  const board = restoreBoard(entry);
  const optimalMoveCount = getMoveCounter(boardSize)(board);
  const assessment = assessSlidePuzzleDifficulty(
    analyzeSlidePuzzleDifficulty(board, optimalMoveCount),
  );
  return [
    ...(optimalMoveCount === recordedMoveCount
      ? []
      : [
          `L${difficulty} ${seed}: 最短手数 ${optimalMoveCount}（問題集は ${recordedMoveCount}）`,
        ]),
    ...(assessment.status === "classified" &&
    assessment.difficulty === difficulty
      ? []
      : [`L${difficulty} ${seed}: レベル ${JSON.stringify(assessment)}`]),
  ];
}

const workers = defineWorkers(import.meta.url, { verifyEntry });

async function verifyPool(): Promise<void> {
  const startedAt = performance.now();
  const jobs = options.readPositiveInteger("jobs", 3);
  const entries = difficultyLevels.flatMap(({ id }) =>
    listSlidePuzzlePoolEntries(id).map((entry) => ({ difficulty: id, entry })),
  );
  const mismatches = (
    await workers.runInProcesses("verifyEntry", entries, jobs)
  ).flat();
  const boardKeys = new Set(
    entries.map(({ entry }) => restoreBoard(entry).join(",")),
  );
  const failures = [
    ...mismatches,
    ...(boardKeys.size === entries.length
      ? []
      : [`同じ盤面の問題 ${entries.length - boardKeys.size}`]),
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

function generatePool() {
  const perLevel = options.readPositiveInteger("per-level", 200);
  const budget = options.readPositiveInteger("budget", 5000);
  const startedAt = performance.now();
  function needOf(level: SlidePuzzleDifficulty) {
    return (
      Math.ceil(
        perLevel / slidePuzzleDifficultyCriteria[level].scrambleLengths.length,
      ) + duplicateAllowance
    );
  }

  const candidatesByProfile = new Map<string, Candidate[]>();
  for (const boardSize of SLIDE_PUZZLE_BOARD_SIZES) {
    const scrambleLengths = scrambleLengthsFor(boardSize);
    if (scrambleLengths.length === 0) {
      continue;
    }
    const counterStartedAt = performance.now();
    const countOptimalMoves = createSlidePuzzleOptimalMoveCounter(boardSize, {
      nodeLimit: nodeLimitByBoardSize[boardSize],
    });
    console.error(
      `${boardSize}x${boardSize} optimal move counter: ${Math.round(performance.now() - counterStartedAt)}ms`,
    );
    for (const scrambleLength of scrambleLengths) {
      const levels = levelsUsing(boardSize, scrambleLength);
      const counts = new Map(levels.map((level) => [level, 0]));
      const profileStartedAt = performance.now();
      let unsupportedCount = 0;
      let slowestMs = 0;
      let index = 0;
      for (
        ;
        levels.some((level) => (counts.get(level) ?? 0) < needOf(level));
        index += 1
      ) {
        if (index >= budget) {
          throw new Error(
            `${boardSize}x${boardSize} scramble length ${scrambleLength} did not supply enough problems`,
          );
        }
        const seed = `sp${boardSize}-${scrambleLength}-${index}`;
        const board = generateSlidePuzzleBoard(seed, {
          size: boardSize,
          scrambleLength,
        });
        const solveStartedAt = performance.now();
        const optimalMoveCount = countOptimalMoves(board);
        slowestMs = Math.max(slowestMs, performance.now() - solveStartedAt);
        const analysis = analyzeSlidePuzzleDifficulty(board, optimalMoveCount);
        if (analysis.status !== "analyzed") {
          unsupportedCount += 1;
          continue;
        }
        const assessment = assessSlidePuzzleDifficulty(analysis);
        const level =
          assessment.status === "classified" ? assessment.difficulty : null;
        const count = level === null ? undefined : counts.get(level);
        if (level === null || count === undefined || count >= needOf(level)) {
          continue;
        }
        counts.set(level, count + 1);
        const key = `${level}:${scrambleLength}`;
        candidatesByProfile.set(key, [
          ...(candidatesByProfile.get(key) ?? []),
          {
            entry: [
              seed,
              boardSize,
              scrambleLength,
              analysis.features.optimalMoveCount,
            ],
            boardKey: board.join(","),
            level,
            detourMoveCount: analysis.features.detourMoveCount,
          },
        ]);
      }
      console.error(
        `${boardSize}x${boardSize} scramble ${scrambleLength}: ${index} candidates, ${unsupportedCount} unsupported, slowest ${Math.round(slowestMs)}ms, ${Math.round(performance.now() - profileStartedAt)}ms`,
      );
    }
  }

  const usedBoards = new Set<string>();
  const levels = Object.fromEntries(
    difficultyLevels.map(({ id }) => {
      const perProfile = slidePuzzleDifficultyCriteria[id].scrambleLengths.map(
        (scrambleLength) =>
          candidatesByProfile.get(`${id}:${scrambleLength}`) ?? [],
      );
      const selected: Candidate[] = [];
      for (let round = 0; selected.length < perLevel; round += 1) {
        const roundCandidates = perProfile.flatMap((candidates) => {
          const candidate = candidates[round];
          return candidate ? [candidate] : [];
        });
        if (roundCandidates.length === 0) {
          throw new Error(
            `Only ${selected.length} level ${id} problems were generated`,
          );
        }
        for (const candidate of roundCandidates) {
          if (
            selected.length < perLevel &&
            !usedBoards.has(candidate.boardKey)
          ) {
            usedBoards.add(candidate.boardKey);
            selected.push(candidate);
          }
        }
      }
      return [id, selected];
    }),
  ) as Record<SlidePuzzleDifficulty, Candidate[]>;

  writeFileSync(
    outputPath,
    formatPoolJson(
      { generatorVersion: SLIDE_PUZZLE_GENERATOR_VERSION },
      Object.fromEntries(
        difficultyLevels.map(({ id }) => [
          id,
          levels[id].map(({ entry }) => entry),
        ]),
      ) as Record<SlidePuzzleDifficulty, SlidePuzzleProblemPoolEntry[]>,
    ),
  );

  for (const { id } of difficultyLevels) {
    const detours = levels[id].map(({ detourMoveCount }) => detourMoveCount);
    const optimalMoveCounts = levels[id].map(({ entry }) => entry[3]);
    console.error(
      `level ${id}: ${levels[id].length} problems, detour ${Math.min(...detours)}-${Math.max(...detours)} (median ${median(detours)}), optimal ${Math.min(...optimalMoveCounts)}-${Math.max(...optimalMoveCounts)} (median ${median(optimalMoveCounts)})`,
    );
  }
  console.error(`total: ${Math.round(performance.now() - startedAt)}ms`);
}

if (isWorkerProcess()) {
  await workers.serve();
} else if (options.has("verify")) {
  await verifyPool();
} else {
  generatePool();
}
