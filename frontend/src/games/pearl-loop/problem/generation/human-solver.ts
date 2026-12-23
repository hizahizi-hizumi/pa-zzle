import {
  countEdges,
  countSharedEdges,
  createEdgeSet,
  type EdgeSet,
  hasAnyEdge,
  hasEdge,
  listEdges,
} from "@/games/pearl-loop/problem/generation/edge-set";
import {
  findContradictionDepth,
  readAhead,
} from "@/games/pearl-loop/problem/generation/lookahead";
import type { ReadingBoard } from "@/games/pearl-loop/problem/generation/reading-board";
import {
  copyReadingState,
  countThreadsAt,
  createReadingState,
  decideEdge,
  decideEdges,
  isDecided,
  type ReadingOutcome,
  type ReadingState,
  readChangedCells,
} from "@/games/pearl-loop/problem/generation/reading-state";
import {
  findEdgeBetween,
  type ReadingName,
  readings,
} from "@/games/pearl-loop/problem/generation/readings";

/** 使う順に並べる。順で変わるのは手詰まりの記録だけで、止まる所と先読みの深さは変わらない。 */
export type KnownReadings = readonly ReadingName[];

/** 慣れていない人も使う読み。 */
export const noviceReadings = ["loop", "pair"] as const satisfies KnownReadings;

/** 慣れた人が盤の上で使う読みの全部。 */
export const expertReadings = [
  "loop",
  "pair",
  "chain",
  "pocket",
  "side",
  "white-diagonal",
  "region",
] as const satisfies KnownReadings;

/** 慣れた人の読みから、真珠の見比べと、見比べを伝える連なりを除いたもの。 */
export const expertReadingsWithoutPair = expertReadings.filter(
  (reading) => reading !== "pair" && reading !== "chain",
);

/** 慣れた人が、仮に決めた先の盤面でも使うとみなす読み。 */
export const expertHeadReadings = [
  "loop",
  "chain",
  "pocket",
  "side",
] as const satisfies KnownReadings;

/** 解けるかを調べる先読みの深さの上限。計算の都合で、人の能力の線ではない。 */
export const MAXIMUM_LOOKAHEAD_DEPTH = 12;

/** 慣れた人が仮に決めた先でも読みを使うときに、調べる深さの上限。計算の都合で置く。 */
const MAXIMUM_EXPERT_HEAD_DEPTH = 6;

/** 基本の読みが止まり、ほかの読みか先読みで進んだ1回。`depth` は先読みのときだけ 1 以上。 */
export type ReadingStall = {
  reading: ReadingName | "lookahead";
  depth: number;
};

export type ReadingOptions = {
  lookaheadDepth?: number;
  /** 偽なら、仮に決めた先で輪が早く閉じることを見ない。 */
  seesLoopAhead?: boolean;
  onStall?: (stall: ReadingStall) => void;
};

/** `stopped` は、使える読みでは先へ進めないこと。 */
type SolveOutcome = "solved" | "stopped" | "contradiction";

/** 基本の読みを、何も決まらなくなるまで進める。 */
function readBasics(state: ReadingState): ReadingOutcome {
  while (state.changedCount > 0) {
    const threads = createEdgeSet();
    const crosses = createEdgeSet();
    if (!readChangedCells(state, threads, crosses)) {
      return "contradiction";
    }
    if (!hasAnyEdge(threads) && !hasAnyEdge(crosses)) {
      return "open";
    }
    state.roundCount += 1;
    const outcome = decideEdges(state, threads, crosses);
    if (outcome !== "open") {
      return outcome;
    }
  }
  return "open";
}

function removeDecided({ threads, crosses }: ReadingState, found: EdgeSet) {
  for (let word = 0; word < found.length; word += 1) {
    found[word]! &= ~(threads[word]! | crosses[word]!);
  }
}

/** 基本の読みが止まった所で、使える読みを順に試し、最初に何かを言えた読みで進める。 */
function readPastStall(
  state: ReadingState,
  known: KnownReadings,
  { lookaheadDepth = 0, seesLoopAhead = true, onStall }: ReadingOptions,
): ReadingOutcome | "stopped" {
  const threads = createEdgeSet();
  const crosses = createEdgeSet();
  for (const reading of known) {
    threads.fill(0);
    crosses.fill(0);
    const outcome = readings[reading](state, threads, crosses);
    if (outcome !== "open") {
      return outcome;
    }
    removeDecided(state, threads);
    removeDecided(state, crosses);
    if (hasAnyEdge(threads) || hasAnyEdge(crosses)) {
      onStall?.({ reading, depth: 0 });
      return decideEdges(state, threads, crosses);
    }
  }
  const depth =
    lookaheadDepth === 0
      ? 0
      : readAhead(state, lookaheadDepth, seesLoopAhead, threads, crosses);
  if (depth === 0) {
    return "stopped";
  }
  onStall?.({ reading: "lookahead", depth });
  return decideEdges(state, threads, crosses);
}

/** `known` の読みと、`lookaheadDepth` 手先までの先読みで、`state` を進め切る。 */
export function readThrough(
  state: ReadingState,
  known: KnownReadings,
  options: ReadingOptions = {},
): SolveOutcome {
  const { edgeCount } = state.board.geometry;
  for (;;) {
    const basicOutcome = readBasics(state);
    if (basicOutcome !== "open") {
      return basicOutcome;
    }
    if (state.decidedCount === edgeCount) {
      return "solved";
    }
    const outcome = readPastStall(state, known, options);
    if (outcome !== "open") {
      return outcome;
    }
  }
}

/** 答えのある盤面で、`known` の読みと先読みだけで、答えが1つと言い切れるか。輪を閉じて解き終えたときは、閉じない場合に行き詰まることも確かめる。 */
export function provesUniqueSolution(
  board: ReadingBoard,
  known: KnownReadings,
  options: ReadingOptions,
): boolean {
  const state = createReadingState(board);
  const outcome = readThrough(state, known, options);
  if (outcome !== "solved") {
    return outcome === "contradiction";
  }
  const { closing } = state;
  if (closing === null) {
    return true;
  }
  const withoutClosing = createReadingState(board);
  const crosses = closing.crosses.slice();
  crosses[closing.edge >> 5]! |= 1 << (closing.edge & 31);
  const reopened = decideEdges(withoutClosing, closing.threads, crosses);
  return reopened === "open"
    ? readThrough(withoutClosing, known, options) === "contradiction"
    : reopened === "contradiction";
}

function expectConsistent<Outcome extends string>(
  outcome: Outcome,
): Exclude<Outcome, "contradiction"> {
  if (outcome === "contradiction") {
    throw new Error("Pearl loop reading contradicted a solvable board");
  }
  return outcome as Exclude<Outcome, "contradiction">;
}

/** 解き切るのに要る先読みの深さの最小。`MAXIMUM_LOOKAHEAD_DEPTH` 手先でも解けなければ `null`。 */
export function measureLookaheadDepth(
  board: ReadingBoard,
  known: KnownReadings,
  seesLoopAhead = true,
): number | null {
  const state = createReadingState(board);
  let outcome = expectConsistent(readThrough(state, known));
  for (let depth = 1; depth <= MAXIMUM_LOOKAHEAD_DEPTH; depth += 1) {
    if (outcome === "solved") {
      return depth - 1;
    }
    outcome = expectConsistent(
      readThrough(state, known, { lookaheadDepth: depth, seesLoopAhead }),
    );
  }
  return outcome === "solved" ? MAXIMUM_LOOKAHEAD_DEPTH : null;
}

/** 答えの糸を求める。読みと `MAXIMUM_LOOKAHEAD_DEPTH` 手先までの先読みで解けなければ `null`。 */
export function findSolutionByReading(board: ReadingBoard): EdgeSet | null {
  const state = createReadingState(board);
  const outcome = expectConsistent(
    readThrough(state, expertReadings, {
      lookaheadDepth: MAXIMUM_LOOKAHEAD_DEPTH,
    }),
  );
  return outcome === "solved" ? state.threads : null;
}

/** 先読みを使わずに `known` の読みだけで進めたとき、決まらずに残る答えの糸の数。 */
export function countUndecidedThreads(
  board: ReadingBoard,
  solution: EdgeSet,
  known: KnownReadings,
): number {
  const state = createReadingState(board);
  return expectConsistent(readThrough(state, known)) === "solved"
    ? 0
    : countEdges(solution) - countSharedEdges(solution, state.threads);
}

/** 仮に決めた先でも `head` の読みを使う人が、行き詰まる回。`depth` 回までに行き詰まらなければ `false`。 */
function contradictsAhead(
  state: ReadingState,
  edge: number,
  threaded: boolean,
  depth: number,
  head: KnownReadings,
): boolean {
  const ahead = copyReadingState(state);
  let outcome = decideEdge(ahead, edge, threaded);
  for (let round = 1; round <= depth && outcome === "open"; round += 1) {
    const threads = createEdgeSet();
    const crosses = createEdgeSet();
    if (!readChangedCells(ahead, threads, crosses)) {
      return true;
    }
    for (const reading of head) {
      const found = readings[reading](ahead, threads, crosses);
      if (found !== "open") {
        return found === "contradiction";
      }
    }
    removeDecidedBothWays(ahead, threads, crosses);
    if (!hasAnyEdge(threads) && !hasAnyEdge(crosses)) {
      return false;
    }
    outcome = decideEdges(ahead, threads, crosses);
  }
  return outcome === "contradiction";
}

/** すでに同じ向きに決まっている境目だけを除く。反対の向きに決まっている境目は、行き詰まりとして残す。 */
function removeDecidedBothWays(
  state: ReadingState,
  threads: EdgeSet,
  crosses: EdgeSet,
): void {
  for (let word = 0; word < threads.length; word += 1) {
    threads[word]! &= ~state.threads[word]!;
    crosses[word]! &= ~state.crosses[word]!;
  }
}

/** 仮に決めて `depth` 回までに行き詰まる境目の全部を、反対に決めて足す。 */
function readAheadWithHead(
  state: ReadingState,
  depth: number,
  head: KnownReadings,
): { threads: EdgeSet; crosses: EdgeSet } | null {
  const threads = createEdgeSet();
  const crosses = createEdgeSet();
  const { edgeCount } = state.board.geometry;
  for (let edge = 0; edge < edgeCount; edge += 1) {
    if (isDecided(state, edge)) {
      continue;
    }
    if (contradictsAhead(state, edge, true, depth, head)) {
      crosses[edge >> 5]! |= 1 << (edge & 31);
    } else if (contradictsAhead(state, edge, false, depth, head)) {
      threads[edge >> 5]! |= 1 << (edge & 31);
    }
  }
  return hasAnyEdge(threads) || hasAnyEdge(crosses)
    ? { threads, crosses }
    : null;
}

export type HeadLookahead = {
  depth: number;
  /** 言えることを全部いちどに見つけても、先読みをし直す回数の最小。 */
  stageCount: number;
};

/** 盤の上で `known`、仮に決めた先で `head` の読みを使う人に要る先読み。調べる深さの上限までに解けなければ `null`。 */
export function measureHeadLookahead(
  board: ReadingBoard,
  known: KnownReadings,
  head: KnownReadings,
): HeadLookahead | null {
  const start = createReadingState(board);
  const startOutcome = expectConsistent(readThrough(start, known));
  if (startOutcome === "solved") {
    return { depth: 0, stageCount: 0 };
  }

  function advance(
    state: ReadingState,
    { threads, crosses }: { threads: EdgeSet; crosses: EdgeSet },
  ): boolean {
    return (
      expectConsistent(decideEdges(state, threads, crosses)) === "solved" ||
      expectConsistent(readThrough(state, known)) === "solved"
    );
  }

  let depth = 0;
  const searched = copyReadingState(start);
  for (let solved = false; !solved; ) {
    let needed = 1;
    let found = readAheadWithHead(searched, needed, head);
    while (found === null) {
      needed += 1;
      if (needed > MAXIMUM_EXPERT_HEAD_DEPTH) {
        return null;
      }
      found = readAheadWithHead(searched, needed, head);
    }
    depth = Math.max(depth, needed);
    solved = advance(searched, found);
  }

  let stageCount = 0;
  const staged = copyReadingState(start);
  for (let solved = false; !solved; ) {
    const found = readAheadWithHead(staged, depth, head);
    if (found === null) {
      return null;
    }
    stageCount += 1;
    solved = advance(staged, found);
  }
  return { depth, stageCount };
}

/** 仮に決めてから行き詰まるまでに、頭の中で決まる境目の数。 */
function countEdgesHeldInHead(
  state: ReadingState,
  edge: number,
  threaded: boolean,
  depth: number,
): number {
  const ahead = copyReadingState(state);
  const { geometry } = ahead.board;
  let count = 1;
  let outcome = decideEdge(ahead, edge, threaded);
  for (let round = 1; round <= depth && outcome === "open"; round += 1) {
    const threads = createEdgeSet();
    const crosses = createEdgeSet();
    if (!readChangedCells(ahead, threads, crosses)) {
      return count;
    }
    for (let cell = 0; cell < geometry.cellCount; cell += 1) {
      const farEnd = ahead.farEnds[cell]!;
      if (
        farEnd > cell &&
        countThreadsAt(ahead.board, ahead.threads, cell) === 1
      ) {
        const closing = findEdgeBetween(ahead.board, cell, farEnd);
        if (closing >= 0 && !isDecided(ahead, closing)) {
          crosses[closing >> 5]! |= 1 << (closing & 31);
        }
      }
    }
    count +=
      countEdges(threads) +
      countEdges(crosses) -
      countSharedEdges(threads, crosses);
    outcome = decideEdges(ahead, threads, crosses);
  }
  return count;
}

/**
 * 先読みの1段。
 * - `depth`: 行き詰まりの最も浅い回。
 * - `usefulCount`: 行き詰まる仮置きの数。
 * - `undecidedCount`: まだ決まっていない境目の数。
 * - `heldEdgeCount`: 最も浅い仮置きで、頭の中で決まる境目の数の最小。
 */
export type LookaheadStage = {
  depth: number;
  usefulCount: number;
  undecidedCount: number;
  heldEdgeCount: number;
};

/** 言えることを全部同時に入れて数える先読みの段。`depth` 手先までで解けなければ `null`。 */
export function listLookaheadStages(
  board: ReadingBoard,
  known: KnownReadings,
  depth: number,
): LookaheadStage[] | null {
  const state = createReadingState(board);
  const { edgeCount } = board.geometry;
  const stages: LookaheadStage[] = [];
  let outcome = expectConsistent(readThrough(state, known));
  while (outcome !== "solved") {
    const threads = createEdgeSet();
    const crosses = createEdgeSet();
    const stage: LookaheadStage = {
      depth: Number.POSITIVE_INFINITY,
      usefulCount: 0,
      undecidedCount: edgeCount - state.decidedCount,
      heldEdgeCount: Number.POSITIVE_INFINITY,
    };
    for (let edge = 0; edge < edgeCount; edge += 1) {
      if (isDecided(state, edge)) {
        continue;
      }
      for (const threaded of [true, false]) {
        const found = findContradictionDepth(
          state,
          edge,
          threaded,
          depth,
          true,
        );
        if (found === 0) {
          continue;
        }
        stage.usefulCount += 1;
        const target = threaded ? crosses : threads;
        target[edge >> 5]! |= 1 << (edge & 31);
        if (found < stage.depth) {
          stage.heldEdgeCount = Number.POSITIVE_INFINITY;
        }
        if (found <= stage.depth) {
          stage.depth = found;
          stage.heldEdgeCount = Math.min(
            stage.heldEdgeCount,
            countEdgesHeldInHead(state, edge, threaded, found),
          );
        }
      }
    }
    if (stage.usefulCount === 0) {
      return null;
    }
    stages.push(stage);
    outcome =
      expectConsistent(decideEdges(state, threads, crosses)) === "solved"
        ? "solved"
        : expectConsistent(readThrough(state, known));
  }
  return stages;
}

/** `known` の読みで止まった所で、答えの糸を1本だけ当てると、残りが先読みなしで終わる糸の割合。止まらずに解ければ 1。 */
export function measureLuckyGuessRatio(
  board: ReadingBoard,
  solution: EdgeSet,
  known: KnownReadings,
): number {
  const state = createReadingState(board);
  if (expectConsistent(readThrough(state, known)) === "solved") {
    return 1;
  }
  const guesses = listEdges(solution).filter(
    (edge) => !hasEdge(state.threads, edge),
  );
  const finishing = guesses.filter(function finishesAfter(edge) {
    const guessed = copyReadingState(state);
    return (
      expectConsistent(decideEdge(guessed, edge, true)) === "solved" ||
      expectConsistent(readThrough(guessed, known)) === "solved"
    );
  });
  return finishing.length / guesses.length;
}
