import { listUndecidedCells } from "@/games/fleet-puzzle/problem/generation/basic-reading";
import {
  type CellSet,
  countCells,
  hasCell,
  noCells,
} from "@/games/fleet-puzzle/problem/generation/cell-set";
import { traceFleetPuzzleHumanSolve } from "@/games/fleet-puzzle/problem/generation/human-solver";
import {
  createFleetPuzzleReadingBoard,
  type FleetPuzzleGeometry,
  type FleetPuzzleShipSlot,
  getFleetPuzzleGeometry,
  getSlotShape,
  listSlotsOfLength,
} from "@/games/fleet-puzzle/problem/generation/reading-board";
import {
  FLEET_PUZZLE_GENERATOR_VERSION,
  type FleetPuzzleIdentifiedProblem,
  type FleetPuzzleProblemIdentity,
} from "@/games/fleet-puzzle/problem/problem";
import type {
  FleetPuzzleBoard,
  FleetPuzzleGiven,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";

/** 船を長い順に、置ける所から一様に選んで置く。置けなくなったら最初からやり直す。 */
function placeShips(
  geometry: FleetPuzzleGeometry,
  fleet: readonly number[],
  random: ProblemRandom,
): FleetPuzzleShipSlot[] {
  while (true) {
    const placed: FleetPuzzleShipSlot[] = [];
    let blocked: CellSet = noCells;
    for (const length of fleet) {
      const open = listSlotsOfLength(geometry, length).filter(
        (slot) => (slot.cells & blocked) === noCells,
      );
      if (open.length === 0) {
        break;
      }
      const slot = pickProblemValue(open, random);
      placed.push(slot);
      blocked |= slot.cells | slot.surroundings;
    }
    if (placed.length === fleet.length) {
      return placed;
    }
  }
}

/**
 * 答えを無作為に作り、`hardestTier` までの読みが止まるたびに未定のマスを1つ見せ、最後に無くても解けるマスを外す。
 * 難易度は指定できない。問題集の生成スクリプトが、できた問題を分類して各難易度へ振り分ける。
 */
export function generateFleetPuzzleProblem(
  identity: FleetPuzzleProblemIdentity,
): FleetPuzzleIdentifiedProblem {
  if (identity.generatorVersion !== FLEET_PUZZLE_GENERATOR_VERSION) {
    throw new Error(
      `Unsupported Fleet Puzzle generator version: ${identity.generatorVersion}`,
    );
  }
  const {
    size,
    fleet: encodedFleet,
    revealPolicy,
    hardestTier,
  } = identity.conditions;
  const random = createProblemSeededRandom(`fleet-puzzle:${identity.seed}`);
  const geometry = getFleetPuzzleGeometry(size);
  const fleet = Array.from(encodedFleet, Number);
  const placed = placeShips(geometry, fleet, random);
  const ships = placed.reduce((cells, slot) => cells | slot.cells, noCells);
  const shapes = new Map(
    placed.flatMap((slot) =>
      slot.cellIndices.map(
        (cellIndex, position) =>
          [cellIndex, getSlotShape(slot, position)] as const,
      ),
    ),
  );
  const clues = geometry.lines.map((line) => countCells(ships & line));

  function createBoard(shownCells: ReadonlySet<number>): FleetPuzzleBoard {
    return {
      size,
      fleet,
      rowClues: clues.slice(0, size),
      columnClues: clues.slice(size),
      givens: Array.from(
        { length: size * size },
        (_, cellIndex): FleetPuzzleGiven | null =>
          shownCells.has(cellIndex) ? (shapes.get(cellIndex) ?? "water") : null,
      ),
    };
  }
  function solve(shownCells: ReadonlySet<number>) {
    const board = createFleetPuzzleReadingBoard(createBoard(shownCells));
    return { board, ...traceFleetPuzzleHumanSolve(board, { hardestTier }) };
  }
  function pickShownCell(cellIndices: readonly number[]): number {
    const shipCells = cellIndices.filter((cellIndex) =>
      hasCell(ships, cellIndex),
    );
    return pickProblemValue(
      revealPolicy === "ship-first" && shipCells.length > 0
        ? shipCells
        : cellIndices,
      random,
    );
  }

  const cellIndices = Array.from({ length: size * size }, (_, index) => index);
  const shownCells = new Set(
    revealPolicy === "any-from-shown"
      ? shuffleProblemValues(cellIndices, random).slice(0, size)
      : [],
  );
  for (
    let trace = solve(shownCells);
    trace.status === "stuck";
    trace = solve(shownCells)
  ) {
    shownCells.add(
      pickShownCell(listUndecidedCells(trace.board, trace.reading)),
    );
  }
  for (const cellIndex of shuffleProblemValues([...shownCells], random)) {
    shownCells.delete(cellIndex);
    if (solve(shownCells).status === "stuck") {
      shownCells.add(cellIndex);
    }
  }
  return { problem: { board: createBoard(shownCells) }, identity };
}
