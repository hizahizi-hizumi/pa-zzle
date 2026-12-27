import {
  countEdges,
  createEdgeSet,
  EDGE_SET_LENGTH,
  type EdgeSet,
  hasEdge,
} from "@/games/pearl-loop/problem/generation/edge-set";
import type { ReadingBoard } from "@/games/pearl-loop/problem/generation/reading-board";

/**
 * 盤面を読む途中の状態。
 * - `threads`・`crosses`: 糸が通る・通らないと決まった境目。
 * - `passages`: マスごとに、まだ成り立つ通り方。`CellReading` の `passages` の番号を桁とする。
 * - `decidedBits`: マスごとに、関わる境目のうち決まったもの。`CellReading` の桁で表す。
 * - `farEnds`: 糸の端のマスから、同じ糸の反対の端のマス。糸の無いマスは自分。糸の途中のマスの値は使わない。
 * - `changedCells`: 前に読んだ後で、関わる境目が決まったマス。
 * - `roundCount`: 基本の読みで何かが決まった回の数。
 * - `closing`: 輪を閉じると解き終わると見て、最後の境目に糸を引いたときの、引く前の状態とその境目。
 */
export type ReadingState = {
  board: ReadingBoard;
  threads: EdgeSet;
  crosses: EdgeSet;
  threadCount: number;
  decidedCount: number;
  passages: Int32Array;
  decidedBits: Int32Array;
  farEnds: Int16Array;
  changedCells: Int16Array;
  changedCount: number;
  isChanged: Uint8Array;
  roundCount: number;
  closing: { threads: EdgeSet; crosses: EdgeSet; edge: number } | null;
};

/**
 * - `open`: 行き詰まっておらず、まだ輪が閉じていない。
 * - `contradiction`: 今の糸と×では、どう引いても決まりに合わない。
 * - `solved`: 1つの輪が閉じ、全部の真珠が決まりどおりに通った。`threads` が答えになる。
 */
export type ReadingOutcome = "open" | "contradiction" | "solved";

export function createReadingState(board: ReadingBoard): ReadingState {
  const { cellCount } = board.geometry;
  return {
    board,
    threads: createEdgeSet(),
    crosses: createEdgeSet(),
    threadCount: 0,
    decidedCount: 0,
    passages: Int32Array.from(
      board.cells,
      ({ passages }) => (1 << passages.length) - 1,
    ),
    decidedBits: new Int32Array(cellCount),
    farEnds: Int16Array.from({ length: cellCount }, (_, cell) => cell),
    changedCells: Int16Array.from({ length: cellCount }, (_, cell) => cell),
    changedCount: cellCount,
    isChanged: new Uint8Array(cellCount).fill(1),
    roundCount: 0,
    closing: null,
  };
}

export function copyReadingState(state: ReadingState): ReadingState {
  return {
    ...state,
    threads: state.threads.slice(),
    crosses: state.crosses.slice(),
    passages: state.passages.slice(),
    decidedBits: state.decidedBits.slice(),
    farEnds: state.farEnds.slice(),
    changedCells: state.changedCells.slice(),
    isChanged: state.isChanged.slice(),
    closing: null,
  };
}

export function isDecided(state: ReadingState, edge: number): boolean {
  return hasEdge(state.threads, edge) || hasEdge(state.crosses, edge);
}

export function countThreadsAt(
  { geometry }: ReadingBoard,
  threads: EdgeSet,
  cell: number,
): number {
  const { cellEdges } = geometry;
  let count = 0;
  for (let index = cell * 4; index < cell * 4 + 4; index += 1) {
    const edge = cellEdges[index]!;
    if (edge >= 0 && hasEdge(threads, edge)) {
      count += 1;
    }
  }
  return count;
}

/** 通り方の集まりに共通する境目。`CellReading` の `passages` と同じ詰め方で返す。 */
export function findCommonEdges(
  { cells }: ReadingBoard,
  cell: number,
  passageSet: number,
): number {
  const { passages } = cells[cell]!;
  let common = -1;
  for (let rest = passageSet; rest !== 0; rest &= rest - 1) {
    common &= passages[31 - Math.clz32(rest & -rest)]!;
  }
  return common;
}

/** `packedEdges`（`findCommonEdges` の値）を、盤面の境目の番号に直して足す。 */
export function addPackedEdges(
  { cells }: ReadingBoard,
  cell: number,
  packedEdges: number,
  threads: EdgeSet,
  crosses: EdgeSet,
): void {
  const { edges } = cells[cell]!;
  for (let rest = packedEdges; rest !== 0; rest &= rest - 1) {
    const bit = 31 - Math.clz32(rest & -rest);
    const edge = edges[bit & 15]!;
    const target = bit < 16 ? threads : crosses;
    target[edge >> 5]! |= 1 << (edge & 31);
  }
}

function fulfillsEveryPearl(
  { cells, pearlCells }: ReadingBoard,
  threads: EdgeSet,
  closingEdge: number,
): boolean {
  for (const cell of pearlCells) {
    const { edges, passages } = cells[cell]!;
    let threadBits = 0;
    for (let bit = 0; bit < edges.length; bit += 1) {
      const edge = edges[bit]!;
      if (edge === closingEdge || hasEdge(threads, edge)) {
        threadBits |= 1 << bit;
      }
    }
    // 糸でない境目は、全部×とみなす。
    const contradicting = (~threadBits & 0xffff) | (threadBits << 16);
    if (!passages.some((passage) => (passage & contradicting) === 0)) {
      return false;
    }
  }
  return true;
}

/**
 * `start` から `goal` までつながった糸の両端を `closingEdge` でつなぐと、1つの輪で全部の真珠が決まりどおりになるか。
 * `otherThreadCount` は、`closingEdge` を除いた糸の数。
 */
export function completesLoop(
  board: ReadingBoard,
  threads: EdgeSet,
  otherThreadCount: number,
  closingEdge: number,
  start: number,
  goal: number,
): boolean {
  const { cellEdges, neighborCells } = board.geometry;
  let cell = start;
  let previous = -1;
  let passedCount = 0;
  do {
    let next = -1;
    for (let index = cell * 4; index < cell * 4 + 4; index += 1) {
      const edge = cellEdges[index]!;
      if (
        edge >= 0 &&
        edge !== closingEdge &&
        neighborCells[index] !== previous &&
        hasEdge(threads, edge)
      ) {
        next = neighborCells[index]!;
        break;
      }
    }
    passedCount += 1;
    if (next < 0 || passedCount > otherThreadCount) {
      return false;
    }
    previous = cell;
    cell = next;
  } while (cell !== goal);
  return (
    passedCount === otherThreadCount &&
    fulfillsEveryPearl(board, threads, closingEdge)
  );
}

const freshThreads = createEdgeSet();
const freshCrosses = createEdgeSet();

function markDecided(
  state: ReadingState,
  fresh: EdgeSet,
  nearPassages: Int32Array,
): void {
  const { nearStarts, nearCells, nearBits } = state.board;
  const { passages, decidedBits, changedCells, isChanged } = state;
  for (let word = 0; word < EDGE_SET_LENGTH; word += 1) {
    for (let rest = fresh[word]!; rest !== 0; rest &= rest - 1) {
      const edge = word * 32 + 31 - Math.clz32(rest & -rest);
      const end = nearStarts[edge + 1]!;
      for (let index = nearStarts[edge]!; index < end; index += 1) {
        const cell = nearCells[index]!;
        passages[cell]! &= nearPassages[index]!;
        decidedBits[cell]! |= nearBits[index]!;
        if (isChanged[cell] === 0) {
          isChanged[cell] = 1;
          changedCells[state.changedCount] = cell;
          state.changedCount += 1;
        }
      }
    }
  }
}

/** 同時に決まった境目を入れる。`contradiction` を返した後の状態は使えない。 */
export function decideEdges(
  state: ReadingState,
  threads: EdgeSet,
  crosses: EdgeSet,
): ReadingOutcome {
  const { board, farEnds } = state;
  const { edgeCells } = board.geometry;
  for (let word = 0; word < EDGE_SET_LENGTH; word += 1) {
    const threadWord = threads[word]! & ~state.threads[word]!;
    const crossWord = crosses[word]! & ~state.crosses[word]!;
    if (
      (threadWord & (crossWord | state.crosses[word]!)) !== 0 ||
      (crossWord & state.threads[word]!) !== 0
    ) {
      return "contradiction";
    }
    freshThreads[word] = threadWord;
    freshCrosses[word] = crossWord;
  }
  for (let word = 0; word < EDGE_SET_LENGTH; word += 1) {
    state.threads[word]! |= freshThreads[word]!;
    state.crosses[word]! |= freshCrosses[word]!;
  }
  const freshThreadCount = countEdges(freshThreads);
  state.threadCount += freshThreadCount;
  state.decidedCount += freshThreadCount + countEdges(freshCrosses);
  markDecided(state, freshThreads, board.nearPassagesWithThread);
  markDecided(state, freshCrosses, board.nearPassagesWithCross);

  for (let word = 0; word < EDGE_SET_LENGTH; word += 1) {
    for (let rest = freshThreads[word]!; rest !== 0; rest &= rest - 1) {
      const edge = word * 32 + 31 - Math.clz32(rest & -rest);
      const first = edgeCells[edge * 2]!;
      const second = edgeCells[edge * 2 + 1]!;
      if (
        countThreadsAt(board, state.threads, first) > 2 ||
        countThreadsAt(board, state.threads, second) > 2
      ) {
        return "contradiction";
      }
      const firstEnd = farEnds[first]!;
      const secondEnd = farEnds[second]!;
      if (firstEnd === second) {
        return completesLoop(
          board,
          state.threads,
          state.threadCount - 1,
          edge,
          first,
          second,
        )
          ? "solved"
          : "contradiction";
      }
      farEnds[firstEnd] = secondEnd;
      farEnds[secondEnd] = firstEnd;
    }
  }
  return "open";
}

/** 1つの境目だけを、糸か×に決める。 */
export function decideEdge(
  state: ReadingState,
  edge: number,
  threaded: boolean,
): ReadingOutcome {
  const decided = createEdgeSet([edge]);
  const none = createEdgeSet();
  return threaded
    ? decideEdges(state, decided, none)
    : decideEdges(state, none, decided);
}

/** 関わる境目が決まったマスを1つずつ見て、残った通り方に共通する境目を足す。通り方が残らないマスがあれば `false`。 */
export function readChangedCells(
  state: ReadingState,
  threads: EdgeSet,
  crosses: EdgeSet,
): boolean {
  const { board, passages, decidedBits, changedCells, isChanged } = state;
  for (let index = 0; index < state.changedCount; index += 1) {
    const cell = changedCells[index]!;
    if (passages[cell] === 0) {
      return false;
    }
    const decided = decidedBits[cell]!;
    addPackedEdges(
      board,
      cell,
      findCommonEdges(board, cell, passages[cell]!) &
        ~(decided | (decided << 16)),
      threads,
      crosses,
    );
  }
  for (let index = 0; index < state.changedCount; index += 1) {
    isChanged[changedCells[index]!] = 0;
  }
  state.changedCount = 0;
  return true;
}
