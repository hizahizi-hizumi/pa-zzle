import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import type {
  LoopPuzzleEdgeState,
  LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import {
  countLoopPuzzleDots,
  getLoopPuzzleEdgeDots,
  listLoopPuzzleCellEdges,
  listLoopPuzzleDotEdges,
} from "@/games/loop-puzzle/puzzle/grid";
import { isLoopPuzzleSolved } from "@/games/loop-puzzle/puzzle/rules";

/**
 * チュートリアルで伝える読み。
 * - `clue`: 数字のまわりの線を、数字と同じ本数にする。
 * - `path`: 線を枝分かれさせず、行き止まりにもしない。
 * - `loop`: まだ解けていないうちは、輪を閉じない。
 * - `corner`: 盤の角の 3 は、角を通る2本が線になる。
 */
export type LoopPuzzleTutorialReadingKind = "clue" | "path" | "loop" | "corner";

export type LoopPuzzleTutorialReading = {
  kind: LoopPuzzleTutorialReadingKind;
  edge: number;
  state: Exclude<LoopPuzzleEdgeState, null>;
  /** 決め手になる数字のマス。数字によらない読みでは `null`。 */
  cell: number | null;
};

function countLines(
  edgeStates: LoopPuzzleEdgeStates,
  edges: readonly number[],
): number {
  return edges.filter((edge) => edgeStates[edge] === "line").length;
}

function listUndecided(
  edgeStates: LoopPuzzleEdgeStates,
  edges: readonly number[],
): number[] {
  return edges.filter((edge) => edgeStates[edge] === null);
}

function readClues(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
): LoopPuzzleTutorialReading[] {
  return board.clues.flatMap((clue, cell): LoopPuzzleTutorialReading[] => {
    if (clue === null) {
      return [];
    }
    const edges = listLoopPuzzleCellEdges(board, cell);
    const undecided = listUndecided(edgeStates, edges);
    const lineCount = countLines(edgeStates, edges);
    const state =
      lineCount === clue
        ? "cross"
        : lineCount + undecided.length === clue
          ? "line"
          : null;
    return state === null
      ? []
      : undecided.map((edge) => ({ kind: "clue", edge, state, cell }));
  });
}

function readPaths(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
): LoopPuzzleTutorialReading[] {
  return Array.from({ length: countLoopPuzzleDots(board) }, (_, dot) => dot)
    .map((dot) => listLoopPuzzleDotEdges(board, dot))
    .flatMap((edges): LoopPuzzleTutorialReading[] => {
      const undecided = listUndecided(edgeStates, edges);
      const lineCount = countLines(edgeStates, edges);
      const state =
        lineCount === 2 || (lineCount === 0 && undecided.length === 1)
          ? "cross"
          : lineCount === 1 && undecided.length === 1
            ? "line"
            : null;
      return state === null
        ? []
        : undecided.map((edge) => ({ kind: "path", edge, state, cell: null }));
    });
}

export function listLoopPuzzleCornerEdges(
  board: LoopPuzzleBoard,
  cell: number,
): number[] {
  const cellEdges = listLoopPuzzleCellEdges(board, cell);
  return Array.from({ length: countLoopPuzzleDots(board) }, (_, dot) => dot)
    .map((dot) => listLoopPuzzleDotEdges(board, dot))
    .filter(
      (edges) =>
        edges.length === 2 && edges.every((edge) => cellEdges.includes(edge)),
    )
    .flat();
}

function readCorners(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
): LoopPuzzleTutorialReading[] {
  return board.clues.flatMap((clue, cell): LoopPuzzleTutorialReading[] =>
    clue === 3
      ? listUndecided(edgeStates, listLoopPuzzleCornerEdges(board, cell)).map(
          (edge) => ({ kind: "corner", edge, state: "line", cell }),
        )
      : [],
  );
}

/** 線をたどって着く、つながった点。 */
function listConnectedDots(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
  start: number,
): Set<number> {
  const connected = new Set([start]);
  for (const dot of connected) {
    for (const edge of listLoopPuzzleDotEdges(board, dot)) {
      if (edgeStates[edge] === "line") {
        for (const other of getLoopPuzzleEdgeDots(board, edge)) {
          connected.add(other);
        }
      }
    }
  }
  return connected;
}

export function closesLoopPuzzleLoop(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
  edge: number,
): boolean {
  const [from, to] = getLoopPuzzleEdgeDots(board, edge);
  return listConnectedDots(board, edgeStates.with(edge, null), from).has(to);
}

function readLoops(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
): LoopPuzzleTutorialReading[] {
  return edgeStates.flatMap((state, edge): LoopPuzzleTutorialReading[] =>
    state === null &&
    closesLoopPuzzleLoop(board, edgeStates, edge) &&
    !isLoopPuzzleSolved(board, edgeStates.with(edge, "line"))
      ? [{ kind: "loop", edge, state: "cross", cell: null }]
      : [],
  );
}

const readers = {
  clue: readClues,
  path: readPaths,
  corner: readCorners,
  loop: readLoops,
} as const satisfies Record<
  LoopPuzzleTutorialReadingKind,
  (
    board: LoopPuzzleBoard,
    edgeStates: LoopPuzzleEdgeStates,
  ) => LoopPuzzleTutorialReading[]
>;

/** 今の盤面から、どれか1つの読みを1回当てるだけで決まる辺を、`kinds` の順に並べる。 */
export function listLoopPuzzleTutorialReadings(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
  kinds: readonly LoopPuzzleTutorialReadingKind[],
): LoopPuzzleTutorialReading[] {
  return kinds.flatMap((kind) => readers[kind](board, edgeStates));
}

/** `kinds` の読みを、決まる辺が無くなるまで当てる。返す読みは当てた順。 */
export function readLoopPuzzleTutorialBoard(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
  kinds: readonly LoopPuzzleTutorialReadingKind[],
): {
  edgeStates: LoopPuzzleEdgeStates;
  readings: LoopPuzzleTutorialReading[];
} {
  const readings: LoopPuzzleTutorialReading[] = [];
  let current = edgeStates;
  for (;;) {
    const [reading] = listLoopPuzzleTutorialReadings(board, current, kinds);
    if (reading === undefined) {
      return { edgeStates: current, readings };
    }
    current = current.with(reading.edge, reading.state);
    readings.push(reading);
  }
}
