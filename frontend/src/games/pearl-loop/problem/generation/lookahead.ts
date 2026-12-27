import {
  addEdge,
  createEdgeSet,
  EDGE_SET_LENGTH,
  type EdgeSet,
  hasAnyEdge,
  hasEdge,
} from "@/games/pearl-loop/problem/generation/edge-set";
import {
  completesLoop,
  countThreadsAt,
  findCommonEdges,
  isDecided,
  type ReadingState,
} from "@/games/pearl-loop/problem/generation/reading-state";
import { findEdgeBetween } from "@/games/pearl-loop/problem/generation/readings";

const MAXIMUM_CELL_COUNT = 160;

// 1問あたり数十万回呼ぶので、仮に決めた先の盤面は、呼ぶたびに作らずに使い回す。
const threads = createEdgeSet();
const crosses = createEdgeSet();
const newThreads = createEdgeSet();
const newCrosses = createEdgeSet();
const closingEdges = createEdgeSet();
const passages = new Int32Array(MAXIMUM_CELL_COUNT);
const decidedBits = new Int32Array(MAXIMUM_CELL_COUNT);
const farEnds = new Int16Array(MAXIMUM_CELL_COUNT);
const changedCells = new Int16Array(MAXIMUM_CELL_COUNT);
const isChanged = new Uint8Array(MAXIMUM_CELL_COUNT);

/**
 * `edge` に糸を通す（`threaded` が偽なら通さない）と仮に決め、基本の読みと、糸の両端をつなぐ境目を使わない読みを、
 * 盤面全体に同時に `depth` 回まで進める。行き詰まった回を返し、行き詰まらなければ 0 を返す。
 * `seesLoop` が偽なら、仮に決めた先で輪が早く閉じることを見ない。
 */
export function findContradictionDepth(
  state: ReadingState,
  edge: number,
  threaded: boolean,
  depth: number,
  seesLoop: boolean,
): number {
  const { board } = state;
  const { edgeCells } = board.geometry;
  const { cells, nearStarts, nearCells, nearBits } = board;
  threads.set(state.threads);
  crosses.set(state.crosses);
  passages.set(state.passages);
  decidedBits.set(state.decidedBits);
  let farEndsCopied = false;
  let threadCount = state.threadCount;
  newThreads.fill(0);
  newCrosses.fill(0);
  addEdge(threaded ? newThreads : newCrosses, edge);

  for (let round = 0; round <= depth; round += 1) {
    let addsThread = false;
    for (let word = 0; word < EDGE_SET_LENGTH; word += 1) {
      const added = newThreads[word]!;
      threads[word]! |= added;
      crosses[word]! |= newCrosses[word]!;
      closingEdges[word] = 0;
      for (let rest = added; rest !== 0; rest &= rest - 1) {
        threadCount += 1;
        addsThread = true;
      }
    }

    if (addsThread) {
      if (!farEndsCopied) {
        farEnds.set(state.farEnds);
        farEndsCopied = true;
      }
      for (let word = 0; word < EDGE_SET_LENGTH; word += 1) {
        for (let rest = newThreads[word]!; rest !== 0; rest &= rest - 1) {
          const added = word * 32 + 31 - Math.clz32(rest & -rest);
          const first = edgeCells[added * 2]!;
          const second = edgeCells[added * 2 + 1]!;
          if (
            countThreadsAt(board, threads, first) > 2 ||
            countThreadsAt(board, threads, second) > 2
          ) {
            return Math.max(round, 1);
          }
          const firstEnd = farEnds[first]!;
          const secondEnd = farEnds[second]!;
          if (firstEnd === second) {
            return !seesLoop ||
              completesLoop(
                board,
                threads,
                threadCount - 1,
                added,
                first,
                second,
              )
              ? 0
              : Math.max(round, 1);
          }
          farEnds[firstEnd] = secondEnd;
          farEnds[secondEnd] = firstEnd;
          if (seesLoop) {
            const closing = findEdgeBetween(board, firstEnd, secondEnd);
            if (
              closing >= 0 &&
              !hasEdge(threads, closing) &&
              !hasEdge(crosses, closing)
            ) {
              addEdge(closingEdges, closing);
            }
          }
        }
      }
    }
    if (round === depth) {
      return 0;
    }

    let changedCount = 0;
    for (let word = 0; word < EDGE_SET_LENGTH; word += 1) {
      const added = newThreads[word]!;
      for (let rest = added | newCrosses[word]!; rest !== 0; rest &= rest - 1) {
        const bit = rest & -rest;
        const decided = word * 32 + 31 - Math.clz32(bit);
        const nearPassages =
          (added & bit) === 0
            ? board.nearPassagesWithCross
            : board.nearPassagesWithThread;
        const end = nearStarts[decided + 1]!;
        for (let index = nearStarts[decided]!; index < end; index += 1) {
          const cell = nearCells[index]!;
          passages[cell]! &= nearPassages[index]!;
          decidedBits[cell]! |= nearBits[index]!;
          if (isChanged[cell] === 0) {
            isChanged[cell] = 1;
            changedCells[changedCount] = cell;
            changedCount += 1;
          }
        }
      }
      newThreads[word] = 0;
      newCrosses[word] = 0;
    }
    let stuck = false;
    for (let index = 0; index < changedCount; index += 1) {
      const cell = changedCells[index]!;
      isChanged[cell] = 0;
      const left = passages[cell]!;
      if (left === 0) {
        stuck = true;
      }
      if (stuck) {
        continue;
      }
      const decided = decidedBits[cell]!;
      const { edges } = cells[cell]!;
      for (
        let rest =
          findCommonEdges(board, cell, left) & ~(decided | (decided << 16));
        rest !== 0;
        rest &= rest - 1
      ) {
        const bit = 31 - Math.clz32(rest & -rest);
        const found = edges[bit & 15]!;
        const target = bit < 16 ? newThreads : newCrosses;
        target[found >> 5]! |= 1 << (found & 31);
      }
    }
    if (stuck) {
      return round + 1;
    }

    for (let word = 0; word < EDGE_SET_LENGTH; word += 1) {
      for (let rest = closingEdges[word]!; rest !== 0; rest &= rest - 1) {
        const closing = word * 32 + 31 - Math.clz32(rest & -rest);
        const first = edgeCells[closing * 2]!;
        const second = edgeCells[closing * 2 + 1]!;
        if (
          farEnds[first] === second &&
          !completesLoop(board, threads, threadCount, closing, first, second)
        ) {
          addEdge(newCrosses, closing);
        }
      }
    }
    let conflict = 0;
    for (let word = 0; word < EDGE_SET_LENGTH; word += 1) {
      conflict |= newThreads[word]! & newCrosses[word]!;
    }
    if (conflict !== 0) {
      return round + 1;
    }
    if (!hasAnyEdge(newThreads) && !hasAnyEdge(newCrosses)) {
      return 0;
    }
  }
  return 0;
}

/**
 * 仮に決めて `maximumDepth` 回以内に行き詰まる境目を、反対に決めて足す。最も浅い回で言えるものだけを足し、その回を返す。
 * 言えることが無ければ 0 を返す。
 */
export function readAhead(
  state: ReadingState,
  maximumDepth: number,
  seesLoop: boolean,
  foundThreads: EdgeSet,
  foundCrosses: EdgeSet,
): number {
  const { edgeCount } = state.board.geometry;
  let shallowest = 0;
  for (let edge = 0; edge < edgeCount; edge += 1) {
    if (isDecided(state, edge)) {
      continue;
    }
    for (const threaded of [true, false]) {
      const depth = findContradictionDepth(
        state,
        edge,
        threaded,
        shallowest || maximumDepth,
        seesLoop,
      );
      if (depth === 0) {
        continue;
      }
      if (shallowest === 0 || depth < shallowest) {
        shallowest = depth;
        foundThreads.fill(0);
        foundCrosses.fill(0);
      }
      addEdge(threaded ? foundCrosses : foundThreads, edge);
    }
  }
  return shallowest;
}
