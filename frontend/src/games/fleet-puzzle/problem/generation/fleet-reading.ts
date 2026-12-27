import {
  type FleetPuzzleReading,
  getUndecidedCells,
  isSameReading,
  toConsistentReading,
} from "@/games/fleet-puzzle/problem/generation/basic-reading";
import {
  type CellSet,
  countCells,
  noCells,
  toCellSet,
} from "@/games/fleet-puzzle/problem/generation/cell-set";
import {
  countCellsByLine,
  type FleetPuzzleGeometry,
  type FleetPuzzleReadingBoard,
  type FleetPuzzleShipSlot,
  getDiagonalNeighbors,
  getSideNeighbors,
  getSlotShape,
  listSlotsOfLength,
} from "@/games/fleet-puzzle/problem/generation/reading-board";

/** 船の長さ（長い順）ごとの、まだ置ける場所。 */
export type FleetPuzzleSlotCandidates = ReadonlyMap<
  number,
  readonly FleetPuzzleShipSlot[]
>;

type OpenRun = { cells: CellSet; surroundings: CellSet };

/** 船の一覧から見た、残りの船。 */
export type FleetPuzzleRemainingFleet = {
  shipCounts: ReadonlyMap<number, number>;
  candidates: FleetPuzzleSlotCandidates;
  /** 端が決まっていない船のマス。 */
  openRuns: readonly OpenRun[];
  /** 見つけた船のマス。 */
  foundCells: CellSet;
};

/** 縦横に続いた船のマスごとに分ける。 */
export function listShipRuns(
  geometry: FleetPuzzleGeometry,
  ships: CellSet,
): CellSet[] {
  const runs: CellSet[] = [];
  let rest = ships;
  while (rest !== noCells) {
    let run = rest & -rest;
    for (
      let grown = (run | getSideNeighbors(geometry, run)) & rest;
      grown !== run;
      grown = (run | getSideNeighbors(geometry, run)) & rest
    ) {
      run = grown;
    }
    runs.push(run);
    rest &= ~run;
  }
  return runs;
}

export function getRunSurroundings(
  geometry: FleetPuzzleGeometry,
  run: CellSet,
): CellSet {
  return (
    (getSideNeighbors(geometry, run) | getDiagonalNeighbors(geometry, run)) &
    ~run
  );
}

/** 最初から見えているマスだけから、船の長さごとに置ける場所を挙げる。 */
export function createInitialSlotCandidates(
  { geometry, shipCounts, givens }: FleetPuzzleReadingBoard,
  { ships }: FleetPuzzleReading,
  readsShapes: boolean,
): FleetPuzzleSlotCandidates {
  const shownWater = toCellSet(
    [...givens].flatMap(([cellIndex, given]) =>
      given === "water" ? [cellIndex] : [],
    ),
  );

  function fitsShownShapes(slot: FleetPuzzleShipSlot): boolean {
    return slot.cellIndices.every(function matchesGiven(cellIndex, position) {
      const given = givens.get(cellIndex);
      return given === undefined || given === getSlotShape(slot, position);
    });
  }

  return new Map(
    [...shipCounts.keys()].map((length) => [
      length,
      listSlotsOfLength(geometry, length).filter(
        (slot) =>
          (slot.cells & shownWater) === noCells &&
          (slot.surroundings & ships) === noCells &&
          (!readsShapes || fitsShownShapes(slot)),
      ),
    ]),
  );
}

/**
 * 見つけた船（まわりが全部海の船）を一覧から除き、残りの船を置ける場所を絞る。
 * 一覧に無い船があるか、置ける場所が残りの隻数に足りなければ `null` を返す。
 */
export function narrowRemainingFleet(
  { geometry, lineClues, shipCounts }: FleetPuzzleReadingBoard,
  { ships, water }: FleetPuzzleReading,
  candidates: FleetPuzzleSlotCandidates,
): FleetPuzzleRemainingFleet | null {
  const remaining = new Map(shipCounts);
  const openRuns: OpenRun[] = [];
  let foundCells = noCells;
  for (const run of listShipRuns(geometry, ships)) {
    const surroundings = getRunSurroundings(geometry, run);
    if ((surroundings & ~water) !== noCells) {
      openRuns.push({ cells: run, surroundings });
      continue;
    }
    const length = countCells(run);
    const count = remaining.get(length) ?? 0;
    if (count === 0) {
      return null;
    }
    remaining.set(length, count - 1);
    foundCells |= run;
  }

  const shipCountsByLine = countCellsByLine(geometry, ships);
  const rooms = lineClues.map(
    (clue, lineIndex) => clue - (shipCountsByLine[lineIndex] ?? 0),
  );
  let blocked = water | foundCells;
  for (const [lineIndex, line] of geometry.lines.entries()) {
    if (rooms[lineIndex] === 0) {
      blocked |= line & ~ships;
    }
  }

  function fitsInRoom({ length, cells, lineIndex }: FleetPuzzleShipSlot) {
    const room = rooms[lineIndex] ?? 0;
    return length <= room || countCells(cells & ~ships) <= room;
  }

  const narrowed = new Map<number, readonly FleetPuzzleShipSlot[]>();
  for (const [length, count] of remaining) {
    const slots =
      count === 0
        ? []
        : (candidates.get(length) ?? []).filter(
            (slot) =>
              (slot.cells & blocked) === noCells &&
              (slot.surroundings & ships) === noCells &&
              fitsInRoom(slot),
          );
    if (slots.length < count) {
      return null;
    }
    narrowed.set(length, slots);
  }
  return { shipCounts: remaining, candidates: narrowed, openRuns, foundCells };
}

/** 続き方の読み。見つけた船があと何マス続くかを残りの船から決め、残りのどの船も入らないマスを海にする。 */
export function applyContinuationReading(
  board: FleetPuzzleReadingBoard,
  reading: FleetPuzzleReading,
  {
    candidates,
    openRuns,
  }: Pick<FleetPuzzleRemainingFleet, "candidates" | "openRuns">,
): FleetPuzzleReading | null {
  const slots = [...candidates.values()].flat();
  const reachable = slots.reduce((cells, slot) => cells | slot.cells, noCells);
  let ships = reading.ships;
  let water = reading.water | (getUndecidedCells(board, reading) & ~reachable);
  for (const run of openRuns) {
    const covering = slots.filter(
      (slot) => (slot.cells & run.cells) === run.cells,
    );
    if (covering.length === 0) {
      return null;
    }
    const union = covering.reduce((cells, slot) => cells | slot.cells, noCells);
    ships |= covering.reduce(
      (cells, slot) => cells & slot.cells,
      board.geometry.allCells,
    );
    water |= run.surroundings & ~union;
  }
  return toConsistentReading(ships, water);
}

/** 残りの船を置いた姿。何隻かをまとめて置いたものも含む。 */
type FleetArrangement = Pick<FleetPuzzleShipSlot, "cells" | "surroundings">;

const emptyArrangement: FleetArrangement = {
  cells: noCells,
  surroundings: noCells,
};

/** 同じ長さの船の置き方を全部見比べる組の数の上限。これより多い所は、人が全部は見比べないとみなす。 */
const MAXIMUM_COMPARED_COUNT = 45;

/** 長さの違う船も一緒に見比べる隻数と、組の数の上限。 */
const MAXIMUM_JOINT_SHIP_COUNT = 3;
export const MAXIMUM_JOINT_COMPARED_COUNT = 100;

function countCombinations(total: number, picked: number): number {
  let count = 1;
  for (let step = 1; step <= picked; step += 1) {
    count = (count * (total - picked + step)) / step;
  }
  return count;
}

/** `base` に `count` 隻を足した置き方のうち、くっつかず、どの行・列の数字も超えないもの。 */
function* extendArrangement(
  board: FleetPuzzleReadingBoard,
  ships: CellSet,
  base: FleetArrangement,
  slots: readonly FleetPuzzleShipSlot[],
  count: number,
): Generator<FleetArrangement> {
  if (count === 0) {
    yield base;
    return;
  }
  for (const [index, slot] of slots.entries()) {
    if (((base.cells | base.surroundings) & slot.cells) !== noCells) {
      continue;
    }
    const extended = {
      cells: base.cells | slot.cells,
      surroundings: base.surroundings | slot.surroundings,
    };
    const fitsClues = countCellsByLine(
      board.geometry,
      ships | extended.cells,
    ).every(
      (shipCount, lineIndex) => shipCount <= (board.lineClues[lineIndex] ?? 0),
    );
    if (fitsClues) {
      yield* extendArrangement(
        board,
        ships,
        extended,
        slots.slice(index + 1),
        count - 1,
      );
    }
  }
}

type RemainingSlots = Pick<
  FleetPuzzleRemainingFleet,
  "shipCounts" | "candidates" | "openRuns"
>;

/** 端の決まらない船のうち、`lengths` のどれかの長さにしかならないもの。 */
function listRunsOwnedBy(
  { candidates, openRuns }: RemainingSlots,
  lengths: ReadonlySet<number>,
): CellSet[] {
  return openRuns
    .map(({ cells }) => cells)
    .filter((run) =>
      [...candidates].every(
        ([length, slots]) =>
          lengths.has(length) ||
          !slots.some((slot) => (slot.cells & run) === run),
      ),
    );
}

function coversRuns(
  { cells }: FleetArrangement,
  runs: readonly CellSet[],
): boolean {
  return runs.every((run) => (cells & run) === run);
}

/** `length` の残りの船の置き方。`comparedCount` は見比べる組の数。その長さと決まった船があれば、そこから置き始める。 */
type LengthArrangements = {
  comparedCount: number;
  extend: (base: FleetArrangement) => Generator<FleetArrangement>;
};

function planArrangements(
  board: FleetPuzzleReadingBoard,
  ships: CellSet,
  remainingSlots: RemainingSlots,
  length: number,
  count: number,
): LengthArrangements {
  const slots = remainingSlots.candidates.get(length) ?? [];
  const ownedRuns = listRunsOwnedBy(remainingSlots, new Set([length]));
  const comparedCounts = ownedRuns.map(
    (run) =>
      slots.filter((slot) => (slot.cells & run) === run).length *
      countCombinations(slots.length - 1, count - 1),
  );
  return {
    comparedCount: Math.min(
      countCombinations(slots.length, count),
      ...comparedCounts,
    ),
    *extend(base) {
      for (const arrangement of extendArrangement(
        board,
        ships,
        base,
        slots,
        count,
      )) {
        if (coversRuns(arrangement, ownedRuns)) {
          yield arrangement;
        }
      }
    },
  };
}

/** 船を置いた後の海。船のまわりと、数字を使い切った行・列の残り。 */
function getArrangementWater(
  { geometry, lineClues }: FleetPuzzleReadingBoard,
  ships: CellSet,
  { cells, surroundings }: FleetArrangement,
): CellSet {
  const placedShips = ships | cells;
  const shipCounts = countCellsByLine(geometry, placedShips);
  return geometry.lines.reduce(
    (water, line, lineIndex) =>
      shipCounts[lineIndex] === lineClues[lineIndex]
        ? water | (line & ~placedShips)
        : water,
    surroundings,
  );
}

type FleetComparison = {
  arrangements: readonly FleetArrangement[];
  /** どの置き方でも、見比べた長さの船が通るマス。 */
  sharedCells: CellSet;
  /** どの置き方でも海になるマス。 */
  sharedWater: CellSet;
};

/** 残りの船の置き方を見比べ、どの置き方でも同じになるマスを挙げる。 */
function compareArrangements(
  board: FleetPuzzleReadingBoard,
  ships: CellSet,
  arrangements: readonly FleetArrangement[],
): FleetComparison {
  const { allCells } = board.geometry;
  return {
    arrangements,
    sharedCells: arrangements.reduce(
      (shared, { cells }) => shared & cells,
      allCells,
    ),
    sharedWater: arrangements.reduce(
      (shared, arrangement) =>
        shared & getArrangementWater(board, ships, arrangement),
      allCells,
    ),
  };
}

function appearsIn(
  { cells, surroundings }: FleetPuzzleShipSlot,
  arrangements: readonly FleetArrangement[],
): boolean {
  return arrangements.some(
    (arrangement) =>
      (cells & arrangement.cells) === cells &&
      (surroundings & arrangement.cells) === noCells,
  );
}

/** 見比べた長さの船は、残った置き方に現れる場所だけにする。ほかの長さの船は、見比べた長さと決まったマスを通る場所を除く。 */
function narrowCandidates(
  candidates: FleetPuzzleSlotCandidates,
  lengths: ReadonlySet<number>,
  { arrangements, sharedCells }: FleetComparison,
): FleetPuzzleSlotCandidates {
  return new Map(
    [...candidates].map(([length, slots]) => [
      length,
      slots.filter((slot) =>
        lengths.has(length)
          ? appearsIn(slot, arrangements)
          : (slot.cells & sharedCells) === noCells,
      ),
    ]),
  );
}

export function countSlots(candidates: FleetPuzzleSlotCandidates): number {
  return [...candidates.values()].reduce(
    (count, slots) => count + slots.length,
    0,
  );
}

/** 船の一覧を使う読みの結果。盤面のマスのほかに、船の長さごとの置ける場所も絞る。 */
export type FleetPuzzleFleetReadingResult = {
  reading: FleetPuzzleReading;
  candidates: FleetPuzzleSlotCandidates;
};

/**
 * 置き場所の読み。長さごとに、残りの船の置き方を並べ、どの置き方でも船になるマスと海になるマスを決める。
 * どの置き方でもその長さの船が通るマスは、その長さの船のマスと覚え、続き方とほかの長さの置き場所を見直す。
 */
export function applyPlacementReading(
  board: FleetPuzzleReadingBoard,
  reading: FleetPuzzleReading,
  remainingSlots: RemainingSlots,
): FleetPuzzleFleetReadingResult | null {
  let { candidates } = remainingSlots;
  while (true) {
    const current = { ...remainingSlots, candidates };
    let { ships, water } = reading;
    let narrowed = candidates;
    for (const [length, count] of remainingSlots.shipCounts) {
      if (count === 0) {
        continue;
      }
      const { comparedCount, extend } = planArrangements(
        board,
        reading.ships,
        current,
        length,
        count,
      );
      if (comparedCount > MAXIMUM_COMPARED_COUNT) {
        continue;
      }
      const comparison = compareArrangements(board, reading.ships, [
        ...extend(emptyArrangement),
      ]);
      if (comparison.arrangements.length === 0) {
        return null;
      }
      ships |= comparison.sharedCells;
      water |= comparison.sharedWater;
      narrowed = narrowCandidates(narrowed, new Set([length]), comparison);
    }
    const placed = toConsistentReading(ships, water);
    if (placed === null) {
      return null;
    }
    if (!isSameReading(placed, reading)) {
      return { reading: placed, candidates: narrowed };
    }
    if (countSlots(narrowed) === countSlots(candidates)) {
      return { reading, candidates };
    }
    const continued = applyContinuationReading(board, reading, {
      ...remainingSlots,
      candidates: narrowed,
    });
    if (continued === null) {
      return null;
    }
    if (!isSameReading(continued, reading)) {
      return { reading: continued, candidates: narrowed };
    }
    candidates = narrowed;
  }
}

/** 見つけた船が、どれもその長さの船を置ける場所にあるか。 */
export function areShipsInCandidateSlots(
  geometry: FleetPuzzleGeometry,
  foundCells: CellSet,
  candidates: FleetPuzzleSlotCandidates,
): boolean {
  return listShipRuns(geometry, foundCells).every((run) =>
    (candidates.get(countCells(run)) ?? []).some(({ cells }) => cells === run),
  );
}

/** 端の決まらない船がどれも残りの船のどれかになり、長さごとに残りの船を全部置けるか。 */
export function canPlaceRemainingFleet(
  board: FleetPuzzleReadingBoard,
  { ships }: FleetPuzzleReading,
  remainingFleet: FleetPuzzleRemainingFleet,
): boolean {
  const { shipCounts, candidates, openRuns } = remainingFleet;
  const slots = [...candidates.values()].flat();
  return (
    openRuns.every((run) =>
      slots.some((slot) => (slot.cells & run.cells) === run.cells),
    ) &&
    [...shipCounts].every(function canPlaceLength([length, count]) {
      const { comparedCount, extend } = planArrangements(
        board,
        ships,
        remainingFleet,
        length,
        count,
      );
      return (
        comparedCount > MAXIMUM_COMPARED_COUNT ||
        !extend(emptyArrangement).next().done
      );
    })
  );
}

/** 残りで最も長い船から、見比べられる隻数までをまとめて置いた置き方。1マスの船は、手がかりが少ないので含めない。 */
function listJointArrangements(
  board: FleetPuzzleReadingBoard,
  ships: CellSet,
  remainingSlots: RemainingSlots,
  comparisonLimit: number,
): { lengths: ReadonlySet<number>; arrangements: FleetArrangement[] } {
  const lengths = new Set<number>();
  let arrangements: FleetArrangement[] = [emptyArrangement];
  let shipCount = 0;
  for (const [length, count] of remainingSlots.shipCounts) {
    if (count === 0) {
      continue;
    }
    shipCount += count;
    if (length === 1 || shipCount > MAXIMUM_JOINT_SHIP_COUNT) {
      break;
    }
    const { comparedCount, extend } = planArrangements(
      board,
      ships,
      remainingSlots,
      length,
      count,
    );
    if (arrangements.length * comparedCount > comparisonLimit) {
      break;
    }
    lengths.add(length);
    arrangements = arrangements.flatMap((arrangement) => [
      ...extend(arrangement),
    ]);
  }
  const ownedRuns = listRunsOwnedBy(remainingSlots, lengths);
  return {
    lengths,
    arrangements: arrangements.filter((arrangement) =>
      coversRuns(arrangement, ownedRuns),
    ),
  };
}

/** 長さの違う船もまとめて置き、数字に収まる形で入りきらない置き方を消して、残った置き方に共通するマスを決める。 */
export function applyJointPlacementReading(
  board: FleetPuzzleReadingBoard,
  reading: FleetPuzzleReading,
  remainingSlots: RemainingSlots,
  comparisonLimit: number,
): FleetPuzzleFleetReadingResult | null {
  const { candidates } = remainingSlots;
  const { lengths, arrangements } = listJointArrangements(
    board,
    reading.ships,
    remainingSlots,
    comparisonLimit,
  );
  if (lengths.size === 0) {
    return { reading, candidates };
  }
  if (arrangements.length === 0) {
    return null;
  }
  const comparison = compareArrangements(board, reading.ships, arrangements);
  const placed = toConsistentReading(
    reading.ships | comparison.sharedCells,
    reading.water | comparison.sharedWater,
  );
  return (
    placed && {
      reading: placed,
      candidates: narrowCandidates(candidates, lengths, comparison),
    }
  );
}
