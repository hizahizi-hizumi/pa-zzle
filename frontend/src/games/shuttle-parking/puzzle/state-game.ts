import {
  listShuttleParkingCarCells,
  listShuttleParkingCarExitSides,
  listShuttleParkingPathCells,
} from "@/games/shuttle-parking/puzzle/lot";
import type {
  ShuttleParkingPuzzle,
  ShuttleParkingState,
} from "@/games/shuttle-parking/puzzle/rules";

/**
 * 全部の状態をたどるための速い盤面。プレイ中の「全員を送り出せるか」の判定と、難易度の分析で使う。ルールは `puzzle/rules.ts` と同じ。
 * 状態は（駐車場に残る車の集合, 色ごとの待機枠の車の定員を入った順に並べたもの）。同じ色・同じ定員の待機車は入れ替えても
 * 同じ状態なので、車の番号を持たない。乗った人数と座席の埋まり方は、残りの車の集合から決まる。
 */
export type AnalysisState = {
  readonly mask: CarSet;
  readonly rows: readonly (readonly number[])[];
};

/**
 * 車の集合。車の番号のビットを立てる。問題集の車は32台を超えるので、32ビットに収まらない `bigint` で持つ。
 */
export type CarSet = bigint;

export const NO_CARS: CarSet = 0n;

export function carSetOf(carId: number): CarSet {
  return 1n << BigInt(carId);
}

export function hasCar(set: CarSet, carId: number): boolean {
  return ((set >> BigInt(carId)) & 1n) === 1n;
}

export function createAnalysisStateKey(state: AnalysisState): string {
  return `${state.mask}:${state.rows.map((row) => row.join(",")).join("/")}`;
}

export function* iterateBits(mask: CarSet): Generator<number> {
  let rest = mask;
  for (let carId = 0; rest; carId += 1, rest >>= 1n) {
    if (rest & 1n) yield carId;
  }
}

export function countBits(mask: CarSet): number {
  let count = 0;
  for (let rest = mask; rest; rest &= rest - 1n) count += 1;
  return count;
}

/** 車ごとに、開いた辺へ向かう進路を塞ぐ車の集合（進路ごと。小さい行・列の側から）。 */
function createSides(puzzle: ShuttleParkingPuzzle): CarSet[][] {
  const { lot } = puzzle;
  const owners = new Map<string, number>();
  lot.cars.forEach((car, carId) => {
    for (const { row, column } of listShuttleParkingCarCells(car)) {
      owners.set(`${row}:${column}`, carId);
    }
  });
  return lot.cars.map((car, carId) =>
    listShuttleParkingCarExitSides(lot, car).map((side) =>
      listShuttleParkingPathCells(lot, car, side).reduce(
        (ray, { row, column }) => {
          const owner = owners.get(`${row}:${column}`);
          return owner === undefined || owner === carId
            ? ray
            : ray | carSetOf(owner);
        },
        NO_CARS,
      ),
    ),
  );
}

export class AnalysisGame {
  readonly puzzle: ShuttleParkingPuzzle;
  readonly bays: number;
  readonly sides: readonly (readonly CarSet[])[];
  readonly carCount: number;
  readonly full: CarSet;
  /** 色を記号順に並べた番号。 */
  readonly colorOf: readonly number[];
  readonly lengths: readonly number[];
  readonly queueColors: readonly number[];
  readonly colorMasks: readonly CarSet[];
  readonly paletteSize: number;
  readonly start: AnalysisState;
  readonly #info = new Map<CarSet, readonly [number, readonly number[]]>();
  readonly #legal = new Map<CarSet, readonly number[]>();
  readonly #wins = new Map<string, boolean>();
  readonly #reach = new Map<string, number>();
  readonly #steps = new Map<string, AnalysisState>();
  readonly #stateLimit: number;

  /** `stateLimit` を超える状態の勝ち負けを覚えようとしたら `RangeError`。 */
  constructor(
    puzzle: ShuttleParkingPuzzle,
    bays: number = puzzle.bayCount,
    stateLimit = Number.POSITIVE_INFINITY,
  ) {
    this.puzzle = puzzle;
    this.bays = bays;
    this.#stateLimit = stateLimit;
    this.sides = createSides(puzzle);
    this.carCount = puzzle.lot.cars.length;
    this.full = (1n << BigInt(this.carCount)) - 1n;
    const palette = [
      ...new Set(puzzle.lot.cars.map(({ color }) => color)),
    ].sort();
    this.paletteSize = palette.length;
    this.colorOf = puzzle.lot.cars.map(({ color }) => palette.indexOf(color));
    this.lengths = puzzle.lot.cars.map(({ capacity }) => capacity);
    this.queueColors = puzzle.passengers.map((color) => palette.indexOf(color));
    this.colorMasks = palette.map((_, color) =>
      this.colorOf.reduce(
        (mask, carColor, carId) =>
          carColor === color ? mask | carSetOf(carId) : mask,
        NO_CARS,
      ),
    );
    this.start = { mask: this.full, rows: palette.map(() => []) };
  }

  /** ルールの状態と同じ盤面。待機枠の車は、色ごとに入った順の定員だけを持つ。 */
  fromPuzzleState(state: ShuttleParkingState): AnalysisState {
    const mask = state.parkedCarIds.reduce(
      (set, carId) => set | carSetOf(carId),
      NO_CARS,
    );
    const rows = Array.from({ length: this.paletteSize }, (_, color) =>
      state.waitingCars
        .filter(({ carId }) => this.colorOf[carId] === color)
        .map(({ carId }) => this.lengths[carId]!),
    );
    return { mask, rows };
  }

  /** 残りの車の集合から、乗った人数（列の先頭の位置）と、色ごとの外に出た車の空き座席。 */
  info(mask: CarSet): readonly [number, readonly number[]] {
    const cached = this.#info.get(mask);
    if (cached) return cached;
    const supply = new Array<number>(this.paletteSize).fill(0);
    for (const carId of iterateBits(this.full & ~mask)) {
      supply[this.colorOf[carId]!]! += this.lengths[carId]!;
    }
    let head = 0;
    for (const color of this.queueColors) {
      if (!supply[color]) break;
      supply[color] -= 1;
      head += 1;
    }
    const result = [head, supply] as const;
    this.#info.set(mask, result);
    return result;
  }

  progress(state: AnalysisState): number {
    return this.info(state.mask)[0];
  }

  waiting(state: AnalysisState): number {
    return state.rows.reduce((sum, row) => sum + row.length, 0);
  }

  step(state: AnalysisState, carId: number): AnalysisState {
    const key = `${createAnalysisStateKey(state)}>${carId}`;
    const cached = this.#steps.get(key);
    if (cached) return cached;
    const mask = state.mask & ~carSetOf(carId);
    const free = this.info(mask)[1];
    const rows = state.rows.map((current, color) => {
      const row =
        color === this.colorOf[carId]
          ? [...current, this.lengths[carId]!]
          : current;
      let consumed =
        row.reduce((sum, length) => sum + length, 0) - free[color]!;
      let index = 0;
      while (index < row.length && consumed >= row[index]!) {
        consumed -= row[index]!;
        index += 1;
      }
      return row.slice(index);
    });
    const child = { mask, rows };
    this.#steps.set(key, child);
    return child;
  }

  /** 待機枠を見ずに、進路が空いている車。 */
  geometricMoves(mask: CarSet): readonly number[] {
    const cached = this.#legal.get(mask);
    if (cached) return cached;
    const moves = [...iterateBits(mask)].filter((carId) =>
      this.sides[carId]!.some((ray) => !(ray & mask)),
    );
    this.#legal.set(mask, moves);
    return moves;
  }

  moves(state: AnalysisState): readonly number[] {
    if (state.mask === NO_CARS || this.waiting(state) >= this.bays) return [];
    return this.geometricMoves(state.mask);
  }

  wins(state: AnalysisState): boolean {
    if (state.mask === NO_CARS) return true;
    const key = createAnalysisStateKey(state);
    const cached = this.#wins.get(key);
    if (cached !== undefined) return cached;
    if (this.#wins.size >= this.#stateLimit) {
      throw new RangeError(
        `Shuttle parking problem has more than ${this.#stateLimit} states`,
      );
    }
    const result = this.moves(state).some((carId) =>
      this.wins(this.step(state, carId)),
    );
    this.#wins.set(key, result);
    return result;
  }

  /** この状態から、どう出しても届く、乗せられる人数の最大。 */
  maxReach(state: AnalysisState): number {
    const key = createAnalysisStateKey(state);
    const cached = this.#reach.get(key);
    if (cached !== undefined) return cached;
    const result = Math.max(
      this.progress(state),
      ...this.moves(state).map((carId) =>
        this.maxReach(this.step(state, carId)),
      ),
    );
    this.#reach.set(key, result);
    return result;
  }

  /** 全員を送り出す出し方（出す車の順）の数。 */
  countSolutions(): number {
    const cache = new Map<string, number>();
    const count = (state: AnalysisState): number => {
      if (state.mask === NO_CARS) return 1;
      const key = createAnalysisStateKey(state);
      const cached = cache.get(key);
      if (cached !== undefined) return cached;
      const total = this.moves(state).reduce(
        (sum, carId) => sum + count(this.step(state, carId)),
        0,
      );
      cache.set(key, total);
      return total;
    };
    return count(this.start);
  }

  /** 1台ずつ一様に無作為に出していく人が勝つ確率。 */
  uniformWinProbability(): number {
    const cache = new Map<string, number>();
    const value = (state: AnalysisState): number => {
      if (state.mask === NO_CARS) return 1;
      const key = createAnalysisStateKey(state);
      const cached = cache.get(key);
      if (cached !== undefined) return cached;
      const moves = this.moves(state);
      const result = moves.length
        ? moves.reduce(
            (sum, carId) => sum + value(this.step(state, carId)),
            0,
          ) / moves.length
        : 0;
      cache.set(key, result);
      return result;
    };
    return value(this.start);
  }
}

/**
 * 解ける最小の待機枠の数。待機枠の数を見ずに出していき、どこかの順で待つ車の数の最大を最も小さくした値 + 1 と同じ。
 * 待機枠を増やして出せなくなる車は無いので、1つから順に増やし、全員を送り出せる最初の数を返す。
 * 待機枠が台数あれば待機枠で止まることは無いので、それでも全部出せないなら `null`。
 */
export function findShuttleParkingMinimumBays(
  puzzle: ShuttleParkingPuzzle,
): number | null {
  for (let bays = 1; bays <= Math.max(1, puzzle.lot.cars.length); bays += 1) {
    const game = new AnalysisGame(puzzle, bays);
    if (game.wins(game.start)) return bays;
  }
  return null;
}
