import {
  type FleetPuzzleReading,
  getUndecidedCells,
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
  let blocked = water;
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
    blocked |= run;
  }

  const shipCountsByLine = countCellsByLine(geometry, ships);
  const rooms = lineClues.map(
    (clue, lineIndex) => clue - (shipCountsByLine[lineIndex] ?? 0),
  );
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
  return { shipCounts: remaining, candidates: narrowed, openRuns };
}

/** 続き方の読み。見つけた船があと何マス続くかを残りの船から決め、残りのどの船も入らないマスを海にする。 */
export function applyContinuationReading(
  board: FleetPuzzleReadingBoard,
  reading: FleetPuzzleReading,
  { candidates, openRuns }: FleetPuzzleRemainingFleet,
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

/** 2隻の組を全部調べる場所の数の上限。これより多い所は、人が全部は見比べないとみなす。 */
const MAXIMUM_PAIRED_SLOT_COUNT = 10;

/** 残りの船の置き方（1隻か2隻の組）ごとの、船のマスとまわり。調べきれない長さは `null`。 */
function listArrangements(
  slots: readonly FleetPuzzleShipSlot[],
  count: number,
): Pick<FleetPuzzleShipSlot, "cells" | "surroundings">[] | null {
  if (count === 1) {
    return [...slots];
  }
  if (count !== 2 || slots.length > MAXIMUM_PAIRED_SLOT_COUNT) {
    return null;
  }
  return slots.flatMap((left, index) =>
    slots
      .slice(index + 1)
      .filter(
        (right) => ((left.cells | left.surroundings) & right.cells) === noCells,
      )
      .map((right) => ({
        cells: left.cells | right.cells,
        surroundings: left.surroundings | right.surroundings,
      })),
  );
}

/** 置き場所の読み。長さごとに、残りの船のどの置き方でも船になるマスと、海になるマスを決める。 */
export function applyPlacementReading(
  { geometry }: FleetPuzzleReadingBoard,
  reading: FleetPuzzleReading,
  { shipCounts, candidates }: Omit<FleetPuzzleRemainingFleet, "openRuns">,
): FleetPuzzleReading | null {
  let { ships, water } = reading;
  for (const [length, count] of shipCounts) {
    if (count === 0) {
      continue;
    }
    const slots = candidates.get(length) ?? [];
    if (slots.length === count) {
      for (const slot of slots) {
        ships |= slot.cells;
        water |= slot.surroundings;
      }
      continue;
    }
    const arrangements = listArrangements(slots, count);
    if (arrangements === null) {
      continue;
    }
    if (arrangements.length === 0) {
      return null;
    }
    ships |= arrangements.reduce(
      (cells, arrangement) => cells & arrangement.cells,
      geometry.allCells,
    );
    water |= arrangements.reduce(
      (cells, arrangement) => cells & arrangement.surroundings,
      geometry.allCells,
    );
  }
  return toConsistentReading(ships, water);
}
