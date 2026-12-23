import {
  createProblemSeededRandom,
  type ProblemRandom,
  type ProblemSeed,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";
import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import {
  listShuttleParkingCarCells,
  SHUTTLE_PARKING_COLORS,
  type ShuttleParkingCapacity,
  type ShuttleParkingCar,
  type ShuttleParkingColor,
  type ShuttleParkingLot,
} from "@/games/shuttle-parking/puzzle/lot";
import {
  createShuttleParkingInitialState,
  listShuttleParkingExitableCarIds,
} from "@/games/shuttle-parking/puzzle/rules";

export type ShuttleParkingGenerationProfile = {
  size: number;
  carCount: { minimum: number; maximum: number };
  colorCount: number;
  /**
   * この数だけ引いた中で、出口から最も遠い所に車を置く。手前に後の車が重なり、塞ぎ合う盤面になる。
   * 多いほど車を置ききれるが、狭い駐車場では似た置き方ばかりになる。
   */
  placementDrawCount: number;
};

const BAY_COUNT = 4;
const OPEN_SIDES = ["top", "right"] as const;

/** 車の割合。足して1にする。 */
const CAPACITY_SHARES = [
  [2, 0.45],
  [3, 0.4],
  [4, 0.15],
] as const satisfies readonly (readonly [ShuttleParkingCapacity, number])[];
/** 待機枠が空いているとき、乗客を乗せずに次の車を出す確率。 */
const EXIT_SHARE = 0.75;
/** 乗客を乗せるとき、満席になるまで同じ色を続ける確率。 */
const FILL_CAR_SHARE = 0.7;

type Placement = Omit<ShuttleParkingCar, "color">;
type PlacementOption = { placement: Placement; exitDistance: number };

function pickCapacity(random: ProblemRandom): ShuttleParkingCapacity {
  let rest = random();
  for (const [capacity, share] of CAPACITY_SHARES) {
    if (rest < share) return capacity;
    rest -= share;
  }
  return CAPACITY_SHARES.at(-1)![0];
}

/** 出口は `OPEN_SIDES` の上と右だけを見る。 */
function listExitablePlacements(
  size: number,
  capacity: ShuttleParkingCapacity,
  occupied: ReadonlySet<number>,
): PlacementOption[] {
  const options: PlacementOption[] = [];
  for (let line = 0; line < size; line += 1) {
    let freeColumns = 0;
    while (
      freeColumns < size &&
      !occupied.has(line * size + size - 1 - freeColumns)
    ) {
      freeColumns += 1;
      if (freeColumns < capacity) continue;
      options.push({
        placement: {
          row: line,
          column: size - freeColumns,
          orientation: "horizontal",
          capacity,
        },
        exitDistance: freeColumns - capacity,
      });
    }
    let freeRows = 0;
    while (freeRows < size && !occupied.has(freeRows * size + line)) {
      freeRows += 1;
      if (freeRows < capacity) continue;
      options.push({
        placement: {
          row: freeRows - capacity,
          column: line,
          orientation: "vertical",
          capacity,
        },
        exitDistance: freeRows - capacity,
      });
    }
  }
  return options;
}

/** 置く時点で出口へ出られる車だけを置くので、置いた逆の順に必ず全部出せる。置けなくなったら `null`。 */
function placeCars(
  { size, placementDrawCount }: ShuttleParkingGenerationProfile,
  carCount: number,
  random: ProblemRandom,
): Placement[] | null {
  const occupied = new Set<number>();
  const placed: Placement[] = [];
  while (placed.length < carCount) {
    const options = listExitablePlacements(
      size,
      pickCapacity(random),
      occupied,
    );
    if (options.length === 0) return null;
    const { placement } = Array.from({ length: placementDrawCount }, () =>
      pickProblemValue(options, random),
    ).reduce((farthest, option) =>
      option.exitDistance > farthest.exitDistance ? option : farthest,
    );
    placed.push(placement);
    for (const { row, column } of listShuttleParkingCarCells({
      ...placement,
      color: "a",
    })) {
      occupied.add(row * size + column);
    }
  }
  return placed;
}

/** 待機枠を超えずに車を出して乗せた順を列にするので、必ず解ける。 */
function createPassengers(
  lot: ShuttleParkingLot,
  random: ProblemRandom,
): ShuttleParkingColor[] {
  const passengers: ShuttleParkingColor[] = [];
  let parkedCarIds = lot.cars.map((_, carId) => carId);
  let waiting: { color: ShuttleParkingColor; emptySeats: number }[] = [];
  while (parkedCarIds.length > 0 || waiting.length > 0) {
    const exits =
      parkedCarIds.length > 0 &&
      waiting.length < BAY_COUNT &&
      random() < EXIT_SHARE;
    if (exits || waiting.length === 0) {
      const carId = pickProblemValue(
        listExitableCarIds(lot, parkedCarIds),
        random,
      );
      const { color, capacity } = lot.cars[carId]!;
      parkedCarIds = parkedCarIds.filter((parked) => parked !== carId);
      waiting.push({ color, emptySeats: capacity });
      continue;
    }
    const { color } = pickProblemValue(waiting, random);
    // 同じ色の車が並んで待つときは、本番と同じく先に入った車から乗せる。
    const car = waiting.find((candidate) => candidate.color === color)!;
    const boarding =
      random() < FILL_CAR_SHARE
        ? car.emptySeats
        : 1 + Math.floor(random() * car.emptySeats);
    for (let count = 0; count < boarding; count += 1) passengers.push(color);
    car.emptySeats -= boarding;
    waiting = waiting.filter(({ emptySeats }) => emptySeats > 0);
  }
  return passengers;
}

/** 待機枠の空きは見ない。 */
function listExitableCarIds(
  lot: ShuttleParkingLot,
  parkedCarIds: number[],
): number[] {
  const puzzle = { lot, passengers: [], bayCount: BAY_COUNT };
  return listShuttleParkingExitableCarIds(puzzle, {
    ...createShuttleParkingInitialState(puzzle),
    parkedCarIds,
  });
}

/** 車を置ききれなければ `null`。 */
export function generateShuttleParkingProblem(
  profile: ShuttleParkingGenerationProfile,
  seed: ProblemSeed,
): ShuttleParkingProblem | null {
  const random = createProblemSeededRandom(seed);
  const { size, carCount, colorCount } = profile;
  const placements = placeCars(
    profile,
    carCount.minimum +
      Math.floor(random() * (carCount.maximum - carCount.minimum + 1)),
    random,
  );
  if (!placements) return null;
  const colors = shuffleProblemValues(
    placements.map((_, index) => SHUTTLE_PARKING_COLORS[index % colorCount]!),
    random,
  );
  const cars = placements
    .map((placement, index) => ({ ...placement, color: colors[index]! }))
    .sort((a, b) => a.row - b.row || a.column - b.column);
  const lot = { size, openSides: OPEN_SIDES, cars };
  return {
    lot,
    passengers: createPassengers(lot, random),
    bayCount: BAY_COUNT,
  };
}
