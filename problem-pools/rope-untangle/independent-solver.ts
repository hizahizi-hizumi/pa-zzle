import type { RopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";

/*
 * 問題集の確かめに使う、問題を作るときとは別の解き方。ロープの並びではなく「どの組で、どちらが上か」だけで盤を表し、
 * 探索の進め方も変えてあるので、作る側の誤りが同じ形では現れない。
 */

/** ロープは両端の穴の小さい順に並べる。`over[i]` は、ロープ i の上に重なるロープの番号のビット。 */
type LayeredBoard = {
  ropes: readonly (readonly [number, number])[];
  over: readonly number[];
};

/** `freed` は、重なっていたロープを、どのロープとも重ならない穴へ外した手か。 */
type NextBoard = { board: LayeredBoard; freed: boolean };

type Progress = (board: LayeredBoard) => number;

function separates(
  [low, high]: readonly [number, number],
  [first, second]: readonly [number, number],
): boolean {
  return (low - first) * (high - first) * (low - second) * (high - second) < 0;
}

function createLayeredBoard(
  ropes: readonly (readonly [number, number])[],
  isOver: (upper: number, lower: number) => boolean,
): LayeredBoard {
  const order = ropes
    .map((_, index) => index)
    .toSorted((first, second) => ropes[first]![0] - ropes[second]![0]);
  return {
    ropes: order.map((index) => ropes[index]!),
    over: order.map((lower) =>
      order.reduce(
        (bits, upper, position) =>
          upper !== lower &&
          separates(ropes[lower]!, ropes[upper]!) &&
          isOver(upper, lower)
            ? bits | (1 << position)
            : bits,
        0,
      ),
    ),
  };
}

function getKey({ ropes, over }: LayeredBoard): string {
  return `${ropes.join()}|${over.join()}`;
}

function countBits(bits: number): number {
  let count = 0;
  for (let rest = bits; rest > 0; rest &= rest - 1) {
    count += 1;
  }
  return count;
}

const countCrossings: Progress = ({ over }) =>
  over.reduce((count, bits) => count + countBits(bits), 0);

const measureTangle: Progress = (board) =>
  countCrossings(board) * 100 +
  board.over.filter((bits, rope) => bits > 0 || isCovering(board, rope)).length;

function isCovering(board: LayeredBoard, rope: number): boolean {
  return board.over.some((other) => (other & (1 << rope)) > 0);
}

/** 重なり・ほどけていないロープ・上に何か乗っているロープの数の和。 */
const measureObstruction: Progress = (board) =>
  countCrossings(board) +
  board.over.filter((bits, rope) => bits > 0 || isCovering(board, rope))
    .length +
  board.over.filter((bits) => bits > 0).length;

function listNextBoards(
  board: LayeredBoard,
  holeCount: number,
  pinnedHoles: readonly number[],
): NextBoard[] {
  const { ropes, over } = board;
  const taken = ropes.flat();
  return ropes.flatMap((rope, moved) =>
    over[moved]! > 0
      ? []
      : rope.flatMap((end, side) =>
          pinnedHoles.includes(end)
            ? []
            : Array.from({ length: holeCount }, (_, hole) => hole)
                .filter((hole) => !taken.includes(hole))
                .map((hole) => {
                  const kept = rope[1 - side]!;
                  const placed = [
                    Math.min(kept, hole),
                    Math.max(kept, hole),
                  ] as const;
                  return {
                    board: createLayeredBoard(
                      ropes.with(moved, placed),
                      (upper, lower) =>
                        upper === moved ||
                        (lower !== moved && (over[lower]! & (1 << upper)) > 0),
                    ),
                    freed:
                      isCovering(board, moved) &&
                      !ropes.some(
                        (other, index) =>
                          index !== moved && separates(placed, other),
                      ),
                  };
                }),
        ),
  );
}

/** 同じ盤を1つの番号にまとめ、盤ごとの手を1度だけ作る。 */
function createBoardGraph({
  board: { holeCount, pinnedHoles },
  ropes,
}: RopeUntangleArrangement) {
  const ids = new Map<string, number>();
  const boards: LayeredBoard[] = [];
  const nextIds: (readonly number[] | undefined)[] = [];
  const freedIds: (readonly number[])[] = [];
  function enter(board: LayeredBoard): number {
    const key = getKey(board);
    const id = ids.get(key) ?? boards.length;
    if (id === boards.length) {
      ids.set(key, id);
      boards.push(board);
    }
    return id;
  }
  const start = enter(
    createLayeredBoard(
      ropes.map(
        ({ holes }) => [Math.min(...holes), Math.max(...holes)] as const,
      ),
      (upper, lower) => upper > lower,
    ),
  );
  function listNexts(id: number): readonly number[] {
    const known = nextIds[id];
    if (known !== undefined) {
      return known;
    }
    const moves = listNextBoards(boards[id]!, holeCount, pinnedHoles).map(
      ({ board, freed }) => ({ next: enter(board), freed }),
    );
    const nexts = [...new Set(moves.map(({ next }) => next))];
    nextIds[id] = nexts;
    freedIds[id] = moves.flatMap(({ next, freed }) => (freed ? [next] : []));
    return nexts;
  }
  return {
    start,
    getBoard: (id: number) => boards[id]!,
    listNexts,
    /** 外す手で着く盤。 */
    listFreed(id: number): readonly number[] {
      listNexts(id);
      return freedIds[id]!;
    },
  };
}

type BoardGraph = ReturnType<typeof createBoardGraph>;

/** 互いに別のロープでできた重なりの組の数。1手では1組しか離せないので、これより少ない手数では解けない。 */
function countSeparatePairs({ over }: LayeredBoard): number {
  const neighbors = over.map((bits, rope) =>
    over.reduce(
      (all, other, index) =>
        (other & (1 << rope)) > 0 ? all | (1 << index) : all,
      bits,
    ),
  );
  function match(remaining: number): number {
    const rope = neighbors.findIndex(
      (bits, index) => (remaining & (1 << index)) > 0 && (bits & remaining) > 0,
    );
    if (rope < 0) {
      return 0;
    }
    const without = remaining & ~(1 << rope);
    let best = match(without);
    for (let other = 0; other < neighbors.length; other += 1) {
      if ((neighbors[rope]! & without & (1 << other)) > 0) {
        best = Math.max(best, 1 + match(without & ~(1 << other)));
      }
    }
    return best;
  }
  return match((1 << over.length) - 1);
}

/** 幅優先で、この手数以内に解けない盤を捨てながら調べた最短手数。この手数で解けなければ `null`。 */
function findShortest(graph: BoardGraph, moveLimit: number): number | null {
  const seen = new Set([graph.start]);
  let line = [graph.start];
  for (let moveCount = 1; moveCount <= moveLimit; moveCount += 1) {
    const ahead: number[] = [];
    for (const id of line) {
      for (const next of graph.listNexts(id)) {
        if (seen.has(next)) {
          continue;
        }
        seen.add(next);
        const separateCount = countSeparatePairs(graph.getBoard(next));
        if (separateCount === 0) {
          return moveCount;
        }
        if (moveCount + separateCount <= moveLimit) {
          ahead.push(next);
        }
      }
    }
    line = ahead;
  }
  return null;
}

/** 良くならない手の最少の回数。良くなる手の重みを 0、ほかの手の重みを 1 として、最も軽い道の重みを求める。 */
function findFewestSetAsides(graph: BoardGraph, progress: Progress): number {
  const settled = new Set<number>();
  let line = [graph.start];
  for (let count = 0; line.length > 0; count += 1) {
    const heavier: number[] = [];
    const queue = line;
    for (const id of queue) {
      if (settled.has(id)) {
        continue;
      }
      settled.add(id);
      const standing = progress(graph.getBoard(id));
      if (standing === 0) {
        return count;
      }
      for (const next of graph.listNexts(id)) {
        (progress(graph.getBoard(next)) < standing ? queue : heavier).push(
          next,
        );
      }
    }
    line = heavier;
  }
  return Number.POSITIVE_INFINITY;
}

/**
 * 外す手だけで着く盤を全部並べて、ほどけた盤があるかと、どこにも行き詰まる盤が無いかを見る。
 * 外す手は重なりを必ず減らすので、行き詰まる盤が無ければ、どの順で外しても解ける。
 */
function measureFreeing(graph: BoardGraph): {
  solvedByFreeing: boolean;
  solvedByAnyFreeingOrder: boolean;
} {
  const reached = new Set([graph.start]);
  let solvedByFreeing = false;
  let stuck = false;
  for (const id of reached) {
    if (countCrossings(graph.getBoard(id)) === 0) {
      solvedByFreeing = true;
      continue;
    }
    const freed = graph.listFreed(id);
    stuck ||= freed.length === 0;
    for (const next of freed) {
      reached.add(next);
    }
  }
  return { solvedByFreeing, solvedByAnyFreeingOrder: !stuck };
}

/** `depth` 手以内で今より良い盤へ着くことだけを繰り返して、解けるか。 */
function isSolvedByLookahead(
  graph: BoardGraph,
  progress: Progress,
  depth: number,
): boolean {
  const stands = new Set([graph.start]);
  for (const stand of stands) {
    const standing = progress(graph.getBoard(stand));
    let around = new Set([stand]);
    let edge = [stand];
    for (let step = 0; step < depth; step += 1) {
      const wider = edge.flatMap((id) => graph.listNexts(id));
      edge = [...new Set(wider)].filter((id) => !around.has(id));
      around = around.union(new Set(edge));
    }
    for (const id of around) {
      const reached = progress(graph.getBoard(id));
      if (reached === 0) {
        return true;
      }
      if (reached < standing) {
        stands.add(id);
      }
    }
  }
  return false;
}

const TRIAL_DEPTH = 2;

/**
 * 2手先までを試す人が、`moveLimit` 手以内に解く確率。盤と、直前の盤と、残りの手数ごとに、解ける確率を終わりの側から求める。
 * 2手で着く盤を直に並べて、選びうる手を決める。
 */
function findTrialSolvedShare(graph: BoardGraph, moveLimit: number): number {
  const known = new Map<string, number>();
  function count(id: number): number {
    return countCrossings(graph.getBoard(id));
  }
  /** この手を打ったときに、2手までで着ける、いちばん重なりの少ない盤と、そこまでの手数。 */
  function judge(next: number): readonly [crossings: number, steps: number] {
    const direct = count(next);
    if (direct === 0) {
      return [0, 1];
    }
    const further = Math.min(...graph.listNexts(next).map(count));
    return further < direct ? [further, TRIAL_DEPTH] : [direct, 1];
  }
  function solveWithin(id: number, previous: number, rest: number): number {
    if (count(id) === 0) {
      return 1;
    }
    if (countSeparatePairs(graph.getBoard(id)) > rest) {
      return 0;
    }
    const key = `${id},${previous},${rest}`;
    const share = known.get(key);
    if (share !== undefined) {
      return share;
    }
    const nexts = graph.listNexts(id);
    const onward = nexts.filter((next) => next !== previous);
    const options = (onward.length > 0 ? onward : nexts).map((next) => {
      const [crossings, steps] = judge(next);
      return { next, crossings, steps };
    });
    const fewest = Math.min(...options.map(({ crossings }) => crossings));
    const soonest = Math.min(
      ...options
        .filter(({ crossings }) => crossings === fewest)
        .map(({ steps }) => steps),
    );
    const choices =
      fewest < count(id)
        ? options.filter(
            ({ crossings, steps }) => crossings === fewest && steps === soonest,
          )
        : options;
    const solved =
      choices.reduce(
        (sum, { next }) => sum + solveWithin(next, id, rest - 1),
        0,
      ) / choices.length;
    known.set(key, solved);
    return solved;
  }
  return solveWithin(graph.start, -1, moveLimit);
}

export type IndependentMeasurement = {
  /** 手数の上限までに解けなければ `null`。 */
  minimumMoveCount: number | null;
  setAsideMoveCounts: { byCrossings: number; byCrossingsAndRopes: number };
  lookaheadMoveCounts: { byCrossings: number; byCrossingsAndRopes: number };
  lookaheadByObstruction: number;
  solvedByFreeing: boolean;
  solvedByAnyFreeingOrder: boolean;
  /** 2手先までを試す人が、手数の上限の2倍以内で解く確率。 */
  measureTwoMoveTrialSolvedShare: () => number;
};

/** この値は「この手数以上」を表す。 */
const DEEPEST_LOOKAHEAD = 6;

export function measureIndependently(
  arrangement: RopeUntangleArrangement,
  moveLimit: number,
): IndependentMeasurement {
  const graph = createBoardGraph(arrangement);
  function findLookahead(progress: Progress): number {
    let depth = 1;
    while (
      depth < DEEPEST_LOOKAHEAD &&
      !isSolvedByLookahead(graph, progress, depth)
    ) {
      depth += 1;
    }
    return depth;
  }
  return {
    minimumMoveCount: findShortest(graph, moveLimit),
    setAsideMoveCounts: {
      byCrossings: findFewestSetAsides(graph, countCrossings),
      byCrossingsAndRopes: findFewestSetAsides(graph, measureTangle),
    },
    lookaheadMoveCounts: {
      byCrossings: findLookahead(countCrossings),
      byCrossingsAndRopes: findLookahead(measureTangle),
    },
    lookaheadByObstruction: findLookahead(measureObstruction),
    ...measureFreeing(graph),
    measureTwoMoveTrialSolvedShare: () =>
      findTrialSolvedShare(graph, moveLimit * 2),
  };
}
