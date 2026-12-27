import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import {
  SHUTTLE_PARKING_SIDES,
  type ShuttleParkingCar,
  type ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import { createPathMasks } from "@/games/shuttle-parking/puzzle/state-game";

/** 色の名前だけが違う問題を同じとみなすため、列に初めて出てくる順の番号に付け直す。 */
function createColorIndex(problem: ShuttleParkingProblem): Map<string, number> {
  const index = new Map<string, number>();
  for (const color of problem.passengers) {
    if (!index.has(color)) index.set(color, index.size);
  }
  return index;
}

type Transform = {
  cell: (row: number, column: number, size: number) => [number, number];
  side: Record<ShuttleParkingSide, ShuttleParkingSide>;
  swapsAxes: boolean;
};

/** 回転・反転の8通り。先頭は動かさない変換。 */
const transforms: readonly Transform[] = [
  {
    cell: (row, column) => [row, column],
    side: { top: "top", right: "right", bottom: "bottom", left: "left" },
    swapsAxes: false,
  },
  {
    cell: (row, column, size) => [column, size - 1 - row],
    side: { top: "right", right: "bottom", bottom: "left", left: "top" },
    swapsAxes: true,
  },
  {
    cell: (row, column, size) => [size - 1 - row, size - 1 - column],
    side: { top: "bottom", right: "left", bottom: "top", left: "right" },
    swapsAxes: false,
  },
  {
    cell: (row, column, size) => [size - 1 - column, row],
    side: { top: "left", right: "top", bottom: "right", left: "bottom" },
    swapsAxes: true,
  },
  {
    cell: (row, column, size) => [row, size - 1 - column],
    side: { top: "top", right: "left", bottom: "bottom", left: "right" },
    swapsAxes: false,
  },
  {
    cell: (row, column, size) => [size - 1 - row, column],
    side: { top: "bottom", right: "right", bottom: "top", left: "left" },
    swapsAxes: false,
  },
  {
    cell: (row, column) => [column, row],
    side: { top: "left", right: "bottom", bottom: "right", left: "top" },
    swapsAxes: true,
  },
  {
    cell: (row, column, size) => [size - 1 - column, size - 1 - row],
    side: { top: "right", right: "top", bottom: "left", left: "bottom" },
    swapsAxes: true,
  },
];

function transformCar(
  car: ShuttleParkingCar,
  size: number,
  transform: Transform,
): string {
  const end =
    car.orientation === "horizontal"
      ? [car.row, car.column + car.capacity - 1]
      : [car.row + car.capacity - 1, car.column];
  const [startRow, startColumn] = transform.cell(car.row, car.column, size);
  const [endRow, endColumn] = transform.cell(end[0]!, end[1]!, size);
  const orientation =
    transform.swapsAxes === (car.orientation === "horizontal") ? "v" : "h";
  return `${Math.min(startRow, endRow)},${Math.min(startColumn, endColumn)}${orientation}${car.capacity}`;
}

/** 盤面を回す・反転する・色を塗り替えるだけで重なる問題は、同じキーになる。 */
export function createShuttleParkingVisualKey(
  problem: ShuttleParkingProblem,
): string {
  const colors = createColorIndex(problem);
  const { lot } = problem;
  const passengers = problem.passengers
    .map((color) => colors.get(color))
    .join("");
  return transforms
    .map((transform) => {
      const sides = SHUTTLE_PARKING_SIDES.filter((side) =>
        lot.openSides.some((open) => transform.side[open] === side),
      ).join(",");
      const cars = lot.cars
        .map(
          (car) =>
            `${transformCar(car, lot.size, transform)}${colors.get(car.color)}`,
        )
        .sort()
        .join(".");
      return `${lot.size}|${sides}|${problem.bayCount}|${cars}|${passengers}`;
    })
    .sort()[0]!;
}

const REFINEMENT_ROUNDS = 4;

/**
 * 車の位置が違っても、色・定員・塞ぎの関係・列・待機枠の数が同じ問題は、同じキーになる。
 * 車の番号に左右されないよう、進路を塞ぐ車の印から車の印を繰り返し作り直す。
 * 塞ぎの関係が違う問題が同じキーになることもあり、重なりを多めに見る。
 */
export function createShuttleParkingPlayKey(
  problem: ShuttleParkingProblem,
): string {
  const colors = createColorIndex(problem);
  const pathMasks = createPathMasks(problem);
  let labels = problem.lot.cars.map(
    (car) => `${colors.get(car.color)}-${car.capacity}`,
  );
  for (let round = 0; round < REFINEMENT_ROUNDS; round += 1) {
    labels = labels.map((label, carId) => {
      const paths = pathMasks[carId]!.map((path) =>
        labels
          .filter((_, other) => path & (1 << other))
          .sort()
          .join("+"),
      ).sort();
      return `${label}[${paths.join("|")}]`;
    });
  }
  const passengers = problem.passengers
    .map((color) => colors.get(color))
    .join("");
  return `${problem.bayCount}|${[...labels].sort().join(";")}|${passengers}`;
}

/** 色は見ない。回転・反転した中で、最も多く重なるときの台数を返す。 */
export function countSharedShuttleParkingCars(
  problem: ShuttleParkingProblem,
  other: ShuttleParkingProblem,
): number {
  const { size } = problem.lot;
  if (size !== other.lot.size) return 0;
  const placements = problem.lot.cars.map((car) =>
    transformCar(car, size, transforms[0]!),
  );
  return Math.max(
    ...transforms.map((transform) => {
      const moved = new Set(
        other.lot.cars.map((car) => transformCar(car, size, transform)),
      );
      return placements.filter((placement) => moved.has(placement)).length;
    }),
  );
}
