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
 * - `path`: 引いた線を枝分かれさせず、端から先へつなげる。
 * - `loop`: まだ解けていないうちは、輪を閉じない。
 * - `dead-end`: 引くと行き止まりになる所には引かない。
 */
export type LoopPuzzleTutorialReadingKind =
  | "clue"
  | "path"
  | "loop"
  | "dead-end";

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

/** 各点に集まる辺を、線の数と、まだ決まっていない辺で読む。 */
function readDots(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
  kind: LoopPuzzleTutorialReadingKind,
  decide: (
    lineCount: number,
    undecidedCount: number,
  ) => LoopPuzzleTutorialReading["state"] | null,
): LoopPuzzleTutorialReading[] {
  return Array.from({ length: countLoopPuzzleDots(board) }, (_, dot) => dot)
    .map((dot) => listLoopPuzzleDotEdges(board, dot))
    .flatMap((edges): LoopPuzzleTutorialReading[] => {
      const undecided = listUndecided(edgeStates, edges);
      const state = decide(countLines(edgeStates, edges), undecided.length);
      return state === null
        ? []
        : undecided.map((edge) => ({ kind, edge, state, cell: null }));
    });
}

function readPaths(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
): LoopPuzzleTutorialReading[] {
  return readDots(board, edgeStates, "path", (lineCount, undecidedCount) => {
    if (lineCount === 2) {
      return "cross";
    }
    return lineCount === 1 && undecidedCount === 1 ? "line" : null;
  });
}

function readDeadEnds(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
): LoopPuzzleTutorialReading[] {
  return readDots(board, edgeStates, "dead-end", (lineCount, undecidedCount) =>
    lineCount === 0 && undecidedCount === 1 ? "cross" : null,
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
  loop: readLoops,
  "dead-end": readDeadEnds,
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
