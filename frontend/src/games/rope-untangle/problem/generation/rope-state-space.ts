import type {
  RopeUntangleBoard,
  RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";

/** 探索の中での盤の番号。重ならないロープどうしの上下だけが違う盤は、同じ番号になる。 */
export type RopeStateId = number;

/** ある盤から打てる手。`nexts` と `frees` は同じ順に並ぶ。 */
export type RopeStateMoves = {
  nexts: readonly RopeStateId[];
  /** 重なりのあったロープを、どのロープとも重ならない穴へ外す手か。 */
  frees: readonly boolean[];
};

/** 1本のロープを、両端の穴から `小さい穴 × 穴の数 + 大きい穴` の1つの数で表す。 */
type RopeCode = number;

type ChordTable = {
  /** `crossings[a * codeCount + b]` は、ロープ a と b が重なれば 1。 */
  crossings: Uint8Array;
  codeCount: number;
  /** ロープの数を 0 から詰めた番号と、その種類の数。 */
  indexes: Uint8Array;
  indexCount: number;
};

const chordTables = new Map<number, ChordTable>();

function createChordTable(holeCount: number): ChordTable {
  const codeCount = holeCount * holeCount;
  const crossings = new Uint8Array(codeCount * codeCount);
  const indexes = new Uint8Array(codeCount);
  const chords: (readonly [number, number])[] = [];
  for (let first = 0; first < holeCount; first += 1) {
    for (let second = first + 1; second < holeCount; second += 1) {
      indexes[first * holeCount + second] = chords.length;
      chords.push([first, second]);
    }
  }
  for (const [a, b] of chords) {
    for (const [c, d] of chords) {
      const shares = a === c || a === d || b === c || b === d;
      const isFirstBetween = a < c && c < b;
      const isSecondBetween = a < d && d < b;
      if (!shares && isFirstBetween !== isSecondBetween) {
        crossings[(a * holeCount + b) * codeCount + c * holeCount + d] = 1;
      }
    }
  }
  return { crossings, codeCount, indexes, indexCount: chords.length };
}

function getChordTable(holeCount: number): ChordTable {
  const table = chordTables.get(holeCount) ?? createChordTable(holeCount);
  chordTables.set(holeCount, table);
  return table;
}

function encodeRope(
  holeCount: number,
  [first, second]: readonly [number, number],
): RopeCode {
  return first < second
    ? first * holeCount + second
    : second * holeCount + first;
}

function decodeRope(
  holeCount: number,
  rope: RopeCode,
): readonly [number, number] {
  return [Math.floor(rope / holeCount), rope % holeCount];
}

/** 重ならない2本の上下を区別しないよう、下から置けるロープのうち、いちばん小さい数を順に選ぶ。 */
function normalizeRopes(
  { crossings, codeCount }: ChordTable,
  codes: readonly RopeCode[],
): RopeCode[] {
  const left = [...codes];
  const ordered: RopeCode[] = [];
  while (left.length > 0) {
    let chosen = -1;
    for (let index = 0; index < left.length; index += 1) {
      const rope = left[index]!;
      if (chosen >= 0 && rope >= left[chosen]!) {
        continue;
      }
      let covers = false;
      for (let lower = 0; lower < index && !covers; lower += 1) {
        covers = crossings[rope * codeCount + left[lower]!] === 1;
      }
      if (!covers) {
        chosen = index;
      }
    }
    ordered.push(left[chosen]!);
    left.splice(chosen, 1);
  }
  return ordered;
}

/**
 * 両端の穴で表したロープを、下から上の決まった順に並べ直す。重ならないロープどうしの上下だけが違う並びは、同じ並びになる。
 */
export function normalizeRopeOrder(
  holeCount: number,
  ropeHoles: readonly (readonly [number, number])[],
): (readonly [number, number])[] {
  return normalizeRopes(
    getChordTable(holeCount),
    ropeHoles.map((holes) => encodeRope(holeCount, holes)),
  ).map((rope) => decodeRope(holeCount, rope));
}

export type RopeStateSpace = {
  start: RopeStateId;
  countCrossings: (state: RopeStateId) => number;
  /** 重なりの数を先に比べ、同じなら、ほどけていないロープの数を比べる測り方。全部ほどけた盤で 0。 */
  measureTangle: (state: RopeStateId) => number;
  /**
   * 重なり・ほどけていないロープ・上に何か乗っているロープの数を、同じ重さで足す測り方。全部ほどけた盤で 0。
   * じゃまなロープをどけて下のロープが動かせるようになっただけでも、良くなったと見る。
   */
  measureObstruction: (state: RopeStateId) => number;
  listMoves: (state: RopeStateId) => RopeStateMoves;
  /** 必ず動かすロープの最少の本数。重なる2本は、どちらかを動かさないと離れない。 */
  countNecessaryMoves: (state: RopeStateId) => number;
  countUntangledRopes: (state: RopeStateId) => number;
};

/** 始めの盤から手を打って着く盤に、初めて着いた順に番号を付けて覚える。 */
export function createRopeStateSpace(
  { holeCount, pinnedHoles }: RopeUntangleBoard,
  ropes: RopeUntangleRopes,
): RopeStateSpace {
  const table = getChordTable(holeCount);
  const { crossings, codeCount, indexes, indexCount } = table;
  const idsByKey = new Map<number, RopeStateId>();
  const ropesById: (readonly RopeCode[])[] = [];
  const crossingCounts: number[] = [];
  const untangledCounts: number[] = [];
  const coveredCounts: number[] = [];
  const movesById: (RopeStateMoves | undefined)[] = [];
  const necessaryCounts: (number | undefined)[] = [];

  function cross(rope: RopeCode, other: RopeCode): boolean {
    return crossings[rope * codeCount + other] === 1;
  }

  function enter(codes: readonly RopeCode[]): RopeStateId {
    const ordered = normalizeRopes(table, codes);
    let key = 0;
    for (const rope of ordered) {
      key = key * indexCount + indexes[rope]!;
    }
    const known = idsByKey.get(key);
    if (known !== undefined) {
      return known;
    }
    const state = ropesById.length;
    let crossingCount = 0;
    let untangledCount = 0;
    let coveredCount = 0;
    for (const [index, rope] of ordered.entries()) {
      let lowerCount = 0;
      let upperCount = 0;
      for (const [otherIndex, other] of ordered.entries()) {
        const crossing = crossings[rope * codeCount + other]!;
        lowerCount += otherIndex < index ? crossing : 0;
        upperCount += otherIndex > index ? crossing : 0;
      }
      crossingCount += upperCount;
      untangledCount += lowerCount + upperCount === 0 ? 1 : 0;
      coveredCount += upperCount === 0 ? 0 : 1;
    }
    idsByKey.set(key, state);
    ropesById.push(ordered);
    crossingCounts.push(crossingCount);
    untangledCounts.push(untangledCount);
    coveredCounts.push(coveredCount);
    return state;
  }

  function crossesAny(rope: RopeCode, others: readonly RopeCode[]): boolean {
    return others.some((other) => cross(rope, other));
  }

  function createMoves(state: RopeStateId): RopeStateMoves {
    const current = ropesById[state]!;
    const ends = current.map((rope) => decodeRope(holeCount, rope));
    const occupied = new Set(ends.flat());
    const nexts: RopeStateId[] = [];
    const frees: boolean[] = [];
    for (const [index, rope] of current.entries()) {
      if (crossesAny(rope, current.slice(index + 1))) {
        continue;
      }
      const rest = current.filter((_, other) => other !== index);
      const wasTangled = crossesAny(rope, rest);
      const [first, second] = ends[index]!;
      for (const [kept, moved] of [
        [first, second],
        [second, first],
      ] as const) {
        if (pinnedHoles.includes(moved)) {
          continue;
        }
        for (let hole = 0; hole < holeCount; hole += 1) {
          if (occupied.has(hole)) {
            continue;
          }
          const placed = encodeRope(holeCount, [kept, hole]);
          const next = enter([...rest, placed]);
          if (!nexts.includes(next)) {
            nexts.push(next);
            frees.push(wasTangled && !crossesAny(placed, rest));
          }
        }
      }
    }
    return { nexts, frees };
  }

  /** 重なりの組のどれにも、選んだロープが1本は入るような、最も少ない本数。 */
  function countCoveringRopes(
    neighbors: readonly number[],
    remaining: number,
  ): number {
    let widest = -1;
    let widestDegree = 0;
    for (let rope = 0; rope < neighbors.length; rope += 1) {
      if ((remaining & (1 << rope)) === 0) {
        continue;
      }
      let degree = 0;
      for (
        let bits = neighbors[rope]! & remaining;
        bits > 0;
        bits &= bits - 1
      ) {
        degree += 1;
      }
      if (degree > widestDegree) {
        widest = rope;
        widestDegree = degree;
      }
    }
    if (widestDegree === 0) {
      return 0;
    }
    const withWidest =
      1 + countCoveringRopes(neighbors, remaining & ~(1 << widest));
    return widestDegree >= withWidest
      ? withWidest
      : Math.min(
          withWidest,
          widestDegree +
            countCoveringRopes(
              neighbors,
              remaining & ~(1 << widest) & ~neighbors[widest]!,
            ),
        );
  }

  function createNecessaryCount(state: RopeStateId): number {
    const current = ropesById[state]!;
    const neighbors = current.map((rope) =>
      current.reduce(
        (bits, other, index) => bits | (cross(rope, other) ? 1 << index : 0),
        0,
      ),
    );
    return countCoveringRopes(neighbors, (1 << current.length) - 1);
  }

  return {
    start: enter(ropes.map(({ holes }) => encodeRope(holeCount, holes))),
    countCrossings: (state) => crossingCounts[state]!,
    measureTangle: (state) =>
      100 * crossingCounts[state]! +
      ropesById[state]!.length -
      untangledCounts[state]!,
    measureObstruction: (state) =>
      crossingCounts[state]! +
      ropesById[state]!.length -
      untangledCounts[state]! +
      coveredCounts[state]!,
    listMoves(state) {
      const moves = movesById[state] ?? createMoves(state);
      movesById[state] = moves;
      return moves;
    },
    countNecessaryMoves(state) {
      const count = necessaryCounts[state] ?? createNecessaryCount(state);
      necessaryCounts[state] = count;
      return count;
    },
    countUntangledRopes: (state) => untangledCounts[state]!,
  };
}
