import {
  applyBasicReading,
  applyShapeReading,
  createInitialReading,
  type FleetPuzzleReading,
  isContradictory,
  isSameReading,
} from "@/games/fleet-puzzle/problem/generation/basic-reading";
import {
  type CellSet,
  countCells,
} from "@/games/fleet-puzzle/problem/generation/cell-set";
import {
  applyContinuationReading,
  applyPlacementReading,
  areShipsInCandidateSlots,
  createInitialSlotCandidates,
  type FleetPuzzleSlotCandidates,
  narrowRemainingFleet,
} from "@/games/fleet-puzzle/problem/generation/fleet-reading";
import type {
  FleetPuzzleReadingBoard,
  FleetPuzzleShipSlot,
} from "@/games/fleet-puzzle/problem/generation/reading-board";

/** 計算の都合で打ち切る局面の数の既定。人の能力の線ではない。 */
const MAXIMUM_NODE_COUNT = 20_000;

/** `solutions` は、`solutionLimit` 個まで見つけた答えの船のマス。打ち切ったら、残りがあるかは分からない。 */
export type FleetPuzzleExactSolveResult = {
  solutions: readonly CellSet[];
  nodeCount: number;
  exceededNodeLimit: boolean;
};

type SettledPosition = {
  reading: FleetPuzzleReading;
  shipCounts: ReadonlyMap<number, number>;
  candidates: FleetPuzzleSlotCandidates;
};

/** 船の置き場所を増やさない読みを、動かなくなるまで当てる。行き詰まれば `null`。 */
function settle(
  board: FleetPuzzleReadingBoard,
  start: FleetPuzzleReading,
  startCandidates: FleetPuzzleSlotCandidates,
): SettledPosition | null {
  let reading = start;
  let candidates = startCandidates;
  while (true) {
    const basic = applyBasicReading(board, reading);
    const shaped = basic && applyShapeReading(board, basic);
    if (shaped === null) {
      return null;
    }
    if (!isSameReading(shaped, reading)) {
      reading = shaped;
      continue;
    }
    if (isContradictory(board, reading)) {
      return null;
    }
    const remaining = narrowRemainingFleet(board, reading, candidates);
    if (remaining === null) {
      return null;
    }
    candidates = remaining.candidates;
    const continued = applyContinuationReading(board, reading, remaining);
    const placed =
      continued && applyPlacementReading(board, continued, remaining);
    if (placed === null) {
      return null;
    }
    candidates = placed.candidates;
    if (isSameReading(placed.reading, reading)) {
      return { reading, shipCounts: remaining.shipCounts, candidates };
    }
    reading = placed.reading;
  }
}

/** すでに船のあるマスを最も多く含む場所。同じなら先に並ぶもの。 */
function pickSlot(
  slots: readonly FleetPuzzleShipSlot[],
  ships: CellSet,
): FleetPuzzleShipSlot | undefined {
  let picked: FleetPuzzleShipSlot | undefined;
  let pickedCount = -1;
  for (const slot of slots) {
    const count = countCells(slot.cells & ships);
    if (count > pickedCount) {
      picked = slot;
      pickedCount = count;
    }
  }
  return picked;
}

/** 残りで最も長い船から、置ける場所を全部試して答えを数える。先読みは使わない。 */
export function countFleetPuzzleSolutions(
  board: FleetPuzzleReadingBoard,
  solutionLimit = 2,
  nodeLimit = MAXIMUM_NODE_COUNT,
): FleetPuzzleExactSolveResult {
  const initialReading = createInitialReading(board, true);
  const initialCandidates = createInitialSlotCandidates(
    board,
    initialReading,
    true,
  );
  const solutions = new Set<CellSet>();
  let nodeCount = 0;
  let exceededNodeLimit = false;

  function isFinished(): boolean {
    return exceededNodeLimit || solutions.size >= solutionLimit;
  }

  function search(
    start: FleetPuzzleReading,
    startCandidates: FleetPuzzleSlotCandidates,
  ): void {
    nodeCount += 1;
    if (nodeCount > nodeLimit) {
      exceededNodeLimit = true;
      return;
    }
    const position = settle(board, start, startCandidates);
    if (position === null) {
      return;
    }
    const { reading, shipCounts, candidates } = position;
    const longest = [...shipCounts].find(([, count]) => count > 0);
    if (longest === undefined) {
      const water = board.geometry.allCells & ~reading.ships;
      // まわりが全部決まった途中のマスは形の読みが見ないので、見えている形に合うかをここで確かめる。
      if (
        !isContradictory(board, { ships: reading.ships, water }) &&
        areShipsInCandidateSlots(
          board.geometry,
          reading.ships,
          initialCandidates,
        )
      ) {
        solutions.add(reading.ships);
      }
      return;
    }
    const [length, count] = longest;
    let slots = candidates.get(length) ?? [];
    while (slots.length >= count) {
      const picked = pickSlot(slots, reading.ships);
      if (!picked) {
        return;
      }
      search(
        {
          ships: reading.ships | picked.cells,
          water: reading.water | picked.surroundings,
        },
        new Map(candidates).set(length, slots),
      );
      if (isFinished()) {
        return;
      }
      slots = slots.filter((slot) => slot !== picked);
    }
  }

  search(initialReading, initialCandidates);
  return { solutions: [...solutions], nodeCount, exceededNodeLimit };
}
