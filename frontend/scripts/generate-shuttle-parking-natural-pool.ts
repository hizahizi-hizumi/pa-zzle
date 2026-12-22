/**
 * 送迎パーキングの問題を、ウォーターソートと同じ考え方で作る。
 * 1. 出す順を先に決め、その順で待機枠4つで送り出せるように列を並べる（必ず解ける）。
 * 2. 目先の自然な手（先頭の色の車があればそれ、無ければどれでも）で60回遊ばせ、詰んだ割合を測る。
 * 3. 規模はレベルごとに決めておき、詰んだ割合の帯に入った問題を採る。
 *
 * 使い方: bun scripts/generate-shuttle-parking-natural-pool.ts <レベル> <問題数> <seed> <秒の上限>
 */
import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";
import {
  createShuttleParkingProblemIdentity,
  type ShuttleParkingProblem,
} from "@/games/shuttle-parking/problem/problem";
import { countShuttleParkingStates } from "@/games/shuttle-parking/puzzle/clearability";
import {
  listShuttleParkingCarCells,
  listShuttleParkingCarExitSides,
  listShuttleParkingPathCells,
  SHUTTLE_PARKING_COLORS,
  type ShuttleParkingCapacity,
  type ShuttleParkingCar,
} from "@/games/shuttle-parking/puzzle/lot";
import {
  createShuttleParkingInitialState,
  exitShuttleParkingCar,
  isShuttleParkingCleared,
  listShuttleParkingExitableCarIds,
} from "@/games/shuttle-parking/puzzle/rules";
import { exitShuttleParkingSessionCar } from "@/games/shuttle-parking/session/session";

const BAY_COUNT = 4;
const TRIAL_COUNT = 60;
/** 幅320の端末で、列をこの行数までに収める。 */
const MAXIMUM_QUEUE_ROWS = 3;
const NARROW_QUEUE_WIDTH = 288;

const profiles = {
  "1": { size: 7, cars: [10, 12], colors: 3, stuck: [-1, 0.05] },
  "2": { size: 8, cars: [14, 16], colors: 4, stuck: [0.05, 0.35] },
  "3": { size: 9, cars: [19, 21], colors: 5, stuck: [0.35, 0.7] },
  "4": { size: 10, cars: [24, 26], colors: 5, stuck: [0.7, 0.9] },
  "5": { size: 11, cars: [29, 32], colors: 6, stuck: [0.9, 1.01] },
} as const;

type Placement = Omit<ShuttleParkingCar, "color">;

function pickCapacity(random: ProblemRandom): ShuttleParkingCapacity {
  const value = random();
  return value < 0.45 ? 2 : value < 0.85 ? 3 : 4;
}

/** 置く時点で上か右へ出られる車だけを置く。3か所から出口に遠いほうを選び、車を重ねる。 */
function placeCars(
  size: number,
  count: number,
  random: ProblemRandom,
): Placement[] | null {
  const occupied = new Uint8Array(size * size);
  const placed: Placement[] = [];
  while (placed.length < count) {
    const capacity = pickCapacity(random);
    const options: { placement: Placement; distance: number }[] = [];
    for (let line = 0; line < size; line += 1) {
      for (let column = size - capacity; column >= 0; column -= 1) {
        if (column === size - capacity) {
          let clear = true;
          for (let c = column; c < size; c += 1) {
            if (occupied[line * size + c]) clear = false;
          }
          if (!clear) break;
        } else if (occupied[line * size + column]) break;
        options.push({
          placement: { row: line, column, orientation: "horizontal", capacity },
          distance: size - column - capacity,
        });
      }
      for (let row = 0; row <= size - capacity; row += 1) {
        if (row === 0) {
          let clear = true;
          for (let r = 0; r < capacity; r += 1) {
            if (occupied[r * size + line]) clear = false;
          }
          if (!clear) break;
        } else if (occupied[(row + capacity - 1) * size + line]) break;
        options.push({
          placement: { row, column: line, orientation: "vertical", capacity },
          distance: row,
        });
      }
    }
    if (options.length === 0) return null;
    let best = pickProblemValue(options, random);
    for (let index = 0; index < 2; index += 1) {
      const other = pickProblemValue(options, random);
      if (other.distance > best.distance) best = other;
    }
    const car = best.placement;
    placed.push(car);
    for (let offset = 0; offset < capacity; offset += 1) {
      occupied[
        car.orientation === "horizontal"
          ? car.row * size + car.column + offset
          : (car.row + offset) * size + car.column
      ] = 1;
    }
  }
  return placed;
}

function listBlockers(lot: ShuttleParkingProblem["lot"]): number[][] {
  const owners = new Map<string, number>();
  lot.cars.forEach((car, index) => {
    for (const { row, column } of listShuttleParkingCarCells(car)) {
      owners.set(`${row}:${column}`, index);
    }
  });
  return lot.cars.map((car) => {
    const side = listShuttleParkingCarExitSides(lot, car)[0]!;
    const blockers = listShuttleParkingPathCells(lot, car, side).flatMap(
      ({ row, column }) => owners.get(`${row}:${column}`) ?? [],
    );
    return [...new Set(blockers)];
  });
}

function createCandidate(
  level: keyof typeof profiles,
  random: ProblemRandom,
): ShuttleParkingProblem | null {
  const { size, cars: range, colors } = profiles[level];
  const count = range[0] + Math.floor(random() * (range[1] - range[0] + 1));
  const placed = placeCars(size, count, random);
  if (!placed) return null;
  const assigned = shuffleProblemValues(
    placed.map((_, index) => SHUTTLE_PARKING_COLORS[index % colors]!),
    random,
  );
  const cars = placed
    .map((placement, index) => ({ ...placement, color: assigned[index]! }))
    .sort((a, b) => a.row - b.row || a.column - b.column);
  const lot = { size, openSides: ["top", "right"] as const, cars };
  const blockers = listBlockers(lot);
  const parked = new Set(cars.keys());
  let waiting: { color: ShuttleParkingCar["color"]; rest: number }[] = [];
  const passengers: ShuttleParkingCar["color"][] = [];
  const order: number[] = [];
  while (parked.size > 0 || waiting.length > 0) {
    const canExit =
      parked.size > 0 && waiting.length < BAY_COUNT && random() < 0.75;
    if (waiting.length === 0 || canExit) {
      const id = pickProblemValue(
        [...parked].filter((car) =>
          blockers[car]!.every((blocker) => !parked.has(blocker)),
        ),
        random,
      );
      parked.delete(id);
      order.push(id);
      waiting.push({ color: cars[id]!.color, rest: cars[id]!.capacity });
      continue;
    }
    const { color } = pickProblemValue(waiting, random);
    const car = waiting.find((candidate) => candidate.color === color)!;
    const boarding =
      random() < 0.7 ? car.rest : 1 + Math.floor(random() * car.rest);
    for (let index = 0; index < boarding; index += 1) passengers.push(color);
    car.rest -= boarding;
    waiting = waiting.filter(({ rest }) => rest > 0);
  }
  const problem = { lot, passengers, bayCount: BAY_COUNT };
  let state = createShuttleParkingInitialState(problem);
  for (const id of order) {
    const exit = exitShuttleParkingCar(problem, state, id);
    if (exit.outcome !== "exited") throw new Error("決めた順で出せない");
    state = exit.state;
  }
  if (!isShuttleParkingCleared(problem, state)) {
    throw new Error("決めた順で解けない");
  }
  return problem;
}

function countNarrowQueueRows(passengers: readonly string[]): number {
  const runs = passengers.join("").match(/(.)\1*/g) ?? [];
  let rows = 1;
  let used = 0;
  for (const { length } of runs) {
    const width = length === 1 ? 8 : length * 6;
    if (used > 0 && used + 4 + width > NARROW_QUEUE_WIDTH) {
      rows += 1;
      used = width;
    } else used += (used > 0 ? 4 : 0) + width;
  }
  return rows;
}

/** 目先の自然な手で遊び、クリアできずに止まるか。出したらすぐ詰む車は、本番と同じく出せない。 */
function getsStuck(
  problem: ShuttleParkingProblem,
  random: ProblemRandom,
): boolean {
  let state = createShuttleParkingInitialState(problem);
  while (!isShuttleParkingCleared(problem, state)) {
    const head = problem.passengers[state.boardedCount];
    const ids = shuffleProblemValues(
      listShuttleParkingExitableCarIds(problem, state),
      random,
    );
    const isHead = (id: number) => problem.lot.cars[id]!.color === head;
    const ordered = [...ids.filter(isHead), ...ids.filter((id) => !isHead(id))];
    let next: typeof state | null = null;
    for (const id of ordered) {
      const exit = exitShuttleParkingSessionCar(problem, state, id);
      if (exit.outcome === "exited") {
        next = exit.state;
        break;
      }
    }
    if (!next) return true;
    state = next;
  }
  return false;
}

function main() {
  const [levelText = "1", count = "5", seed = "1", seconds = "50"] =
    Bun.argv.slice(2);
  const level = levelText as keyof typeof profiles;
  const random = createProblemSeededRandom(`natural:${level}:${seed}`);
  const [minimum, maximum] = profiles[level].stuck;
  const tally = { tried: 0, built: 0, long: 0, band: 0, states: 0, ok: 0 };
  const rates: number[] = [];
  const started = performance.now();
  while (
    tally.ok < Number(count) &&
    performance.now() - started < Number(seconds) * 1000
  ) {
    tally.tried += 1;
    const problem = createCandidate(level, random);
    if (!problem) continue;
    tally.built += 1;
    if (countNarrowQueueRows(problem.passengers) > MAXIMUM_QUEUE_ROWS) {
      tally.long += 1;
      continue;
    }
    let stuck = 0;
    for (let trial = 0; trial < TRIAL_COUNT; trial += 1) {
      if (getsStuck(problem, random)) stuck += 1;
    }
    const rate = stuck / TRIAL_COUNT;
    rates.push(rate);
    if (rate <= minimum || rate > maximum) {
      tally.band += 1;
      continue;
    }
    let states: number;
    try {
      states = countShuttleParkingStates(problem);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      tally.states += 1;
      continue;
    }
    tally.ok += 1;
    console.log(
      JSON.stringify({
        level,
        seed: createShuttleParkingProblemIdentity(problem).seed,
        stuckRate: Math.round(rate * 100) / 100,
        cars: problem.lot.cars.length,
        people: problem.passengers.length,
        runs: problem.passengers.join("").match(/(.)\1*/g)!.length,
        states,
      }),
    );
  }
  rates.sort((a, b) => a - b);
  console.error(
    JSON.stringify({
      level,
      seconds: Math.round((performance.now() - started) / 1000),
      ...tally,
      medianStuckRate: rates[Math.floor(rates.length / 2)],
    }),
  );
}

main();
