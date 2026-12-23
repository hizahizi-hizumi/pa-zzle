import { isInNumericRange, type NumericRange } from "@/games/difficulty";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  type ProblemSeed,
  pickProblemValue,
} from "@/games/problem-seed";
import {
  type ShuttleParkingDifficulty,
  shuttleParkingDifficultyCriteria,
} from "@/games/shuttle-parking/difficulty";
import {
  analyzeShuttleParkingDifficulty,
  SHUTTLE_PARKING_PHASES,
} from "@/games/shuttle-parking/problem/difficulty-analysis";
import { isShuttleParkingPresentable } from "@/games/shuttle-parking/problem/generation/presentation";
import { generateShuttleParkingProblem } from "@/games/shuttle-parking/problem/generator";
import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";

/** 続けてこの数だけ変えても良くならなければ、別の問題から始めるほうが早い。 */
const IDLE_CHANGE_LIMIT = 80;
/** 変えるたびに調べるので、出題の上限より早く見切る。 */
const GROWTH_STATE_LIMIT = 4_000;
/** 1か所を変えるだけでは良くならない所を抜けるため、続けてもう1か所変える確率。 */
const SECOND_CHANGE_SHARE = 0.4;
/** 列を変えずに、駐車場の色を入れ替える確率。 */
const COLOR_SWAP_SHARE = 0.4;
/** 続いて並ぶ同じ色の乗客を、分けずに動かす確率。 */
const WHOLE_RUN_SHARE = 0.6;
/** 乗客を動かす先は、同じ色のかたまりで数えてここまで。遠くへ動かすと、解けない列になりやすい。 */
const MOVE_DISTANCE = 4;

const STUCK_RATES = [
  "randomStuckRate",
  "naturalStuckRate",
  "lookAheadStuckRate",
] as const;

function measureGap(value: number, { minimum, maximum }: NumericRange): number {
  return Math.max(minimum - value, value - maximum, 0);
}

/** 大きいほどレベルの条件に近い。`assessShuttleParkingDifficulty` の条件をすべて満たすと1。 */
function measureCloseness(
  problem: ShuttleParkingProblem,
  level: ShuttleParkingDifficulty,
): number {
  if (!isShuttleParkingPresentable(problem)) return Number.NEGATIVE_INFINITY;
  const analysis = analyzeShuttleParkingDifficulty(problem, GROWTH_STATE_LIMIT);
  if (analysis.status !== "analyzed") return Number.NEGATIVE_INFINITY;
  const { features } = analysis;
  const criteria = shuttleParkingDifficultyCriteria[level];
  const { choices, minimums } = criteria.missteps;
  const reachedShare =
    SHUTTLE_PARKING_PHASES.reduce((sum, phase) => {
      const minimum = minimums[phase];
      const value = features.missteps[choices][phase];
      return sum + (minimum > 0 ? Math.min(1, value / minimum) : 1);
    }, 0) / SHUTTLE_PARKING_PHASES.length;
  if (
    STUCK_RATES.every((key) => isInNumericRange(features[key], criteria[key]))
  ) {
    return reachedShare;
  }
  // 割合が範囲に入った問題を、必ず上に置く。
  return STUCK_RATES.reduce(
    (closeness, key) =>
      closeness - 2 * measureGap(features[key], criteria[key]),
    reachedShare - 1,
  );
}

/** 席の数が同じ2台を選ぶので、色ごとの席の数は変わらない。 */
function swapColors(
  problem: ShuttleParkingProblem,
  random: ProblemRandom,
): ShuttleParkingProblem {
  const { cars } = problem.lot;
  const first = pickProblemValue(cars, random);
  const partners = cars.filter(
    ({ capacity, color }) =>
      capacity === first.capacity && color !== first.color,
  );
  if (partners.length === 0) return problem;
  const second = pickProblemValue(partners, random);
  return {
    ...problem,
    lot: {
      ...problem.lot,
      cars: cars.map((car) => {
        if (car === first) return { ...car, color: second.color };
        if (car === second) return { ...car, color: first.color };
        return car;
      }),
    },
  };
}

function listRuns(
  passengers: readonly ShuttleParkingColor[],
): ShuttleParkingColor[][] {
  const runs: ShuttleParkingColor[][] = [];
  for (const color of passengers) {
    const last = runs.at(-1);
    if (last?.[0] === color) last.push(color);
    else runs.push([color]);
  }
  return runs;
}

function movePassengers(
  problem: ShuttleParkingProblem,
  random: ProblemRandom,
): ShuttleParkingProblem {
  const runs = listRuns(problem.passengers);
  const index = Math.floor(random() * runs.length);
  const run = runs[index]!;
  const moved = run.splice(
    0,
    random() < WHOLE_RUN_SHARE
      ? run.length
      : 1 + Math.floor(random() * run.length),
  );
  const distance =
    Math.floor(random() * (2 * MOVE_DISTANCE + 1)) - MOVE_DISTANCE;
  runs.splice(Math.max(0, index + distance), 0, moved);
  return { ...problem, passengers: runs.flat() };
}

function change(
  problem: ShuttleParkingProblem,
  random: ProblemRandom,
): ShuttleParkingProblem {
  return random() < COLOR_SWAP_SHARE
    ? swapColors(problem, random)
    : movePassengers(problem, random);
}

/**
 * 1問を作り、列の並びと車の色を少しずつ変えて、レベルの条件に近づける。
 * 車を置ききれなければ `null`。条件に届かないこともあるので、使う前に判定する。
 */
export function growShuttleParkingProblem(
  level: ShuttleParkingDifficulty,
  seed: ProblemSeed,
): ShuttleParkingProblem | null {
  const generated = generateShuttleParkingProblem(
    shuttleParkingDifficultyCriteria[level].generationProfile,
    seed,
  );
  if (!generated) return null;
  const random = createProblemSeededRandom(`growth:${seed}`);
  let best = generated;
  let bestCloseness = measureCloseness(best, level);
  let idleCount = 0;
  while (bestCloseness < 1 && idleCount < IDLE_CHANGE_LIMIT) {
    const once = change(best, random);
    const changed =
      random() < SECOND_CHANGE_SHARE ? change(once, random) : once;
    const closeness = measureCloseness(changed, level);
    idleCount = closeness > bestCloseness ? 0 : idleCount + 1;
    if (closeness >= bestCloseness) {
      best = changed;
      bestCloseness = closeness;
    }
  }
  return best;
}
