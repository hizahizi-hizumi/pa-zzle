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
const MAXIMUM_JOINT_COMPARED_COUNT = 100;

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

function decideCommonCells(
  { geometry }: FleetPuzzleReadingBoard,
  { ships, water }: FleetPuzzleReading,
  arrangements: readonly FleetArrangement[],
): FleetPuzzleReading | null {
  if (arrangements.length === 0) {
    return null;
  }
  const common = arrangements.reduce(
    (shared, { cells, surroundings }) => ({
      cells: shared.cells & cells,
      surroundings: shared.surroundings & surroundings,
    }),
    { cells: geometry.allCells, surroundings: geometry.allCells },
  );
  return toConsistentReading(ships | common.cells, water | common.surroundings);
}

type RemainingSlots = Pick<
  FleetPuzzleRemainingFleet,
  "shipCounts" | "candidates"
>;

/** 置き場所の読み。長さごとに、残りの船のどの置き方でも船になるマスと、海になるマスを決める。 */
export function applyPlacementReading(
  board: FleetPuzzleReadingBoard,
  reading: FleetPuzzleReading,
  { shipCounts, candidates }: RemainingSlots,
): FleetPuzzleReading | null {
  let { ships, water } = reading;
  for (const [length, count] of shipCounts) {
    const slots = candidates.get(length) ?? [];
    if (
      count === 0 ||
      countCombinations(slots.length, count) > MAXIMUM_COMPARED_COUNT
    ) {
      continue;
    }
    const decided = decideCommonCells(board, { ships, water }, [
      ...extendArrangement(
        board,
        reading.ships,
        emptyArrangement,
        slots,
        count,
      ),
    ]);
    if (decided === null) {
      return null;
    }
    ({ ships, water } = decided);
  }
  return { ships, water };
}

/** 端の決まらない船がどれも残りの船のどれかになり、長さごとに残りの船を全部置けるか。 */
export function canPlaceRemainingFleet(
  board: FleetPuzzleReadingBoard,
  { ships }: FleetPuzzleReading,
  { shipCounts, candidates, openRuns }: FleetPuzzleRemainingFleet,
): boolean {
  const slots = [...candidates.values()].flat();
  return (
    openRuns.every((run) =>
      slots.some((slot) => (slot.cells & run.cells) === run.cells),
    ) &&
    [...shipCounts].every(function canPlaceLength([length, count]) {
      const slotsOfLength = candidates.get(length) ?? [];
      return (
        countCombinations(slotsOfLength.length, count) >
          MAXIMUM_COMPARED_COUNT ||
        !extendArrangement(
          board,
          ships,
          emptyArrangement,
          slotsOfLength,
          count,
        ).next().done
      );
    })
  );
}

/** 残りで最も長い船から、見比べられる隻数までをまとめて置いた置き方。1マスの船は、手がかりが少ないので含めない。 */
function listJointArrangements(
  board: FleetPuzzleReadingBoard,
  ships: CellSet,
  { shipCounts, candidates }: RemainingSlots,
): FleetArrangement[] {
  let arrangements: readonly FleetArrangement[] = [emptyArrangement];
  let shipCount = 0;
  for (const [length, count] of shipCounts) {
    if (count === 0) {
      continue;
    }
    const slots = candidates.get(length) ?? [];
    shipCount += count;
    if (
      length === 1 ||
      shipCount > MAXIMUM_JOINT_SHIP_COUNT ||
      arrangements.length * countCombinations(slots.length, count) >
        MAXIMUM_JOINT_COMPARED_COUNT
    ) {
      break;
    }
    arrangements = arrangements.flatMap((arrangement) => [
      ...extendArrangement(board, ships, arrangement, slots, count),
    ]);
  }
  return [...arrangements];
}

/**
 * 残りの船が数字に収まる形で入りきらない置き方を消し、残った置き方に共通するマスを決める。
 * `length` の船の場所も、残った置き方に現れるものだけに絞る。
 */
export function applyJointPlacementReading(
  board: FleetPuzzleReadingBoard,
  reading: FleetPuzzleReading,
  remainingSlots: RemainingSlots,
  length: number,
): {
  reading: FleetPuzzleReading;
  candidates: FleetPuzzleSlotCandidates;
} | null {
  const { candidates } = remainingSlots;
  const arrangements = listJointArrangements(
    board,
    reading.ships,
    remainingSlots,
  );
  if (arrangements.some(({ cells }) => cells === noCells)) {
    return { reading, candidates };
  }
  const decided = decideCommonCells(board, reading, arrangements);
  return (
    decided && {
      reading: decided,
      candidates: new Map(candidates).set(
        length,
        (candidates.get(length) ?? []).filter((slot) =>
          arrangements.some(({ cells }) => (slot.cells & cells) === slot.cells),
        ),
      ),
    }
  );
}
