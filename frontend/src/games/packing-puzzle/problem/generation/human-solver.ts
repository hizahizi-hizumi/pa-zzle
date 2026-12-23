import {
  countBits,
  countCandidatesByCell,
  createInitialReadingPosition,
  hasCell,
  isFilledPosition,
  leavesMisfitGap,
  leavesUnfillableGap,
  listCandidatesOnCell,
  type PackingPuzzleReadingBoard,
  type PackingPuzzleReadingPosition,
  placeOnPosition,
} from "@/games/packing-puzzle/problem/generation/reading-board";

/**
 * 正しくない置き方を外すのに要る読み。上ほど浅い。
 * - 0: 見て分かる。置くと、残りのピースのマス数の和で作れない広さの空きが残る。
 * - 1: 1個先。置いた後に、見て分かる置き方を除くと、入るもののない所が残る。
 * - 2: 2個先。置いた後、1通りしか残らない所へ1個を続けて置くと、入るもののない所が残る。
 * - 3: 一本道。1通りしか残らない所へ2個以上を続けて置くと、入るもののない所が残る。
 * - 4: 枝分かれ。一本道では行き詰まらず、2通り以上残る所で、どれを置いてもその先の一本道が行き詰まる。
 * 「所」は、空きマス（そこを覆う置き方）と、残りのピース（置ける所）の2種類。
 */
export type PackingPuzzleReadingDepth = 0 | 1 | 2 | 3 | 4;

const readingDepths = [0, 1, 2, 3, 4] as const;

type PackingPuzzleReader = {
  /** 外したい置き方に続けて、頭の中で置く数の上限。 */
  followLimit: number;
  /** 枝分かれを比べる所の、残る置き方の数の上限。 */
  branchLimit: number;
  /** 頭の中の局面でも、1個のピースしか入らない所を見つけ、そのピースをほかの置き場所から除いていくか。 */
  tracksReservedPieces: boolean;
  /** 頭の中の局面で、あるピースの残った置き場所がどれも通るマスを見つけ、ほかのピースをそのマスに置かないか。 */
  tracksUnavoidableCells: boolean;
  /** 頭の中の局面で、1個分の空きを残りのピースの形と見比べ、合うピースの無い置き方をしないか。 */
  tracksMisfitGaps: boolean;
};

/** レベルを決める基準の読み方。上限は計算を止めるための値で、人の能力を表さない。 */
const standardPackingPuzzleReader: PackingPuzzleReader = {
  followLimit: 3,
  branchLimit: 3,
  tracksReservedPieces: false,
  tracksUnavoidableCells: false,
  tracksMisfitGaps: false,
};

/** 見落とさずに先まで追う人の読み方。基準の読み方で深く見えるだけの盤面を見分けるために使う。 */
export const keenPackingPuzzleReader: PackingPuzzleReader = {
  followLimit: 5,
  branchLimit: 3,
  tracksReservedPieces: true,
  tracksUnavoidableCells: false,
  tracksMisfitGaps: false,
};

/**
 * 盤面とピースを見比べて分かることまで使う読み方。使うのは、ピースの残った置き場所がどれも通るマスと、1個分の空きの形。
 * 気づくかは人によるので、レベルを決める読み方には入れず、気づいた人には下のレベルの読みで解けてしまう盤面を見分けるために使う。
 * 片方だけに気づく人も、両方に気づく人もいる。両方を使うと、読みが浅くなる代わりに見比べる数が増える盤面があるので、分けて読む。
 */
export const attentivePackingPuzzleReaders: readonly PackingPuzzleReader[] = [
  standardPackingPuzzleReader,
  keenPackingPuzzleReader,
].flatMap((reader) => [
  { ...reader, tracksUnavoidableCells: true },
  { ...reader, tracksMisfitGaps: true },
  { ...reader, tracksUnavoidableCells: true, tracksMisfitGaps: true },
]);

/**
 * 1つの所を絞る読み。`weight` は頭の中で置くピースの数、`lookaheadCount` は頭の中で置いてみる置き方の数、
 * `candidateCount` はその所に入る置き方の数。
 */
type PackingPuzzleSpotReading = {
  weight: number;
  lookaheadCount: number;
  candidateCount: number;
};

/** 最も浅い読みで決まる所を探した1回。`spots` は、決まったピースごとの最も軽い読みを軽い順に並べる。 */
type PackingPuzzleReadingStep = {
  depth: PackingPuzzleReadingDepth;
  remainingPieceCount: number;
  spots: readonly (PackingPuzzleSpotReading & { placement: number })[];
};

export type PackingPuzzleReadingTrace = {
  steps: readonly PackingPuzzleReadingStep[];
  /** 上限まで読んでも決まる所が無くなったときに、残っているピースの数。 */
  stuckPieceCount: number;
};

/** `weight` は、外したい置き方の後に頭の中で続けて置く数。 */
type Refutation = { depth: PackingPuzzleReadingDepth; weight: number };

/** 頭の中で置いた後の局面。`candidates` は、見て分かる置き方を除いた残り。 */
type ImaginedPosition = PackingPuzzleReadingPosition & {
  hasDeadSpot: boolean;
  forcedPlacements: readonly number[] | null;
  /** 一本道で行き詰まるまでに置く数。`searchedFollowCount` 個までに行き詰まらなければ無限大。 */
  followCount: number;
  searchedFollowCount: number;
  /** 枝分かれを比べる読みの重さ。続けて置ける数の上限ごとに求める。 */
  branchWeights: (number | undefined)[];
};

const wordBits = 32;

function compareSpotReadings(
  first: PackingPuzzleSpotReading,
  second: PackingPuzzleSpotReading,
): number {
  return (
    first.weight - second.weight ||
    first.lookaheadCount - second.lookaheadCount ||
    first.candidateCount - second.candidateCount
  );
}

function createPackingPuzzleReader(
  board: PackingPuzzleReadingBoard,
  {
    followLimit,
    branchLimit,
    tracksReservedPieces,
    tracksUnavoidableCells,
    tracksMisfitGaps,
  }: PackingPuzzleReader,
) {
  const { placementPieces, placementLows, placementHighs, answerPlacements } =
    board;
  const imagined = new Map<number, Map<number, ImaginedPosition>>();

  function isAnswer(placement: number): boolean {
    return answerPlacements[placementPieces[placement]!] === placement;
  }

  function listGaplessCandidates(
    position: PackingPuzzleReadingPosition,
  ): Uint16Array {
    return position.candidates.filter(
      (candidate) => !leavesUnfillableGap(board, position, candidate),
    );
  }

  /** 1個のピースしか入らないマスを見つけ、そのピースの、そのマスを覆わない置き方を除く。 */
  function dropPlacementsOfReservedPieces(
    candidates: Uint16Array,
  ): Uint16Array {
    const piecesByCell = new Uint32Array(wordBits * 2);
    for (const candidate of candidates) {
      const piece = 1 << placementPieces[candidate]!;
      forEachCell(placementLows[candidate]!, 0, (cell) => {
        piecesByCell[cell]! |= piece;
      });
      forEachCell(placementHighs[candidate]!, wordBits, (cell) => {
        piecesByCell[cell]! |= piece;
      });
    }
    const reservedLows = new Int32Array(board.pieceCount);
    const reservedHighs = new Int32Array(board.pieceCount);
    piecesByCell.forEach((pieces, cell) => {
      if (pieces === 0 || (pieces & (pieces - 1)) !== 0) {
        return;
      }
      const piece = 31 - Math.clz32(pieces);
      if (cell < wordBits) {
        reservedLows[piece]! |= 1 << cell;
      } else {
        reservedHighs[piece]! |= 1 << (cell - wordBits);
      }
    });
    return candidates.filter((candidate) => {
      const piece = placementPieces[candidate]!;
      return (
        (reservedLows[piece]! & ~placementLows[candidate]!) === 0 &&
        (reservedHighs[piece]! & ~placementHighs[candidate]!) === 0
      );
    });
  }

  /**
   * 残った置き場所がどれも同じマスを通るピースを見つけ、ほかのピースの、そのマスを覆う置き方を除く。
   * 置き場所が1つだけのピースは、続けて置く読みで扱うので除く。
   */
  function dropPlacementsOnUnavoidableCells(
    candidates: Uint16Array,
  ): Uint16Array {
    const placementCounts = new Uint16Array(board.pieceCount);
    const unavoidableLows = new Int32Array(board.pieceCount).fill(-1);
    const unavoidableHighs = new Int32Array(board.pieceCount).fill(-1);
    for (const candidate of candidates) {
      const piece = placementPieces[candidate]!;
      placementCounts[piece]! += 1;
      unavoidableLows[piece]! &= placementLows[candidate]!;
      unavoidableHighs[piece]! &= placementHighs[candidate]!;
    }
    return candidates.filter((candidate) =>
      placementCounts.every(
        (count, piece) =>
          count < 2 ||
          piece === placementPieces[candidate] ||
          ((unavoidableLows[piece]! & placementLows[candidate]!) === 0 &&
            (unavoidableHighs[piece]! & placementHighs[candidate]!) === 0),
      ),
    );
  }

  function hasDeadSpot({
    low,
    high,
    remaining,
    candidates,
  }: PackingPuzzleReadingPosition): boolean {
    let coveredLow = 0;
    let coveredHigh = 0;
    let placeable = 0;
    for (const candidate of candidates) {
      coveredLow |= placementLows[candidate]!;
      coveredHigh |= placementHighs[candidate]!;
      placeable |= 1 << placementPieces[candidate]!;
    }
    return (
      (low & ~coveredLow) !== 0 ||
      (high & ~coveredHigh) !== 0 ||
      (remaining & ~placeable) !== 0
    );
  }

  function imagine(
    position: PackingPuzzleReadingPosition,
    placement: number,
  ): ImaginedPosition {
    const low = position.low & ~placementLows[placement]!;
    const high = position.high & ~placementHighs[placement]!;
    const remaining = position.remaining & ~(1 << placementPieces[placement]!);
    // high は32ビット、残りのピースは16個までなので、合わせても正確に表せる整数に収まる。
    const innerKey = (high >>> 0) * 0x1_0000 + remaining;
    let byRest = imagined.get(low);
    if (!byRest) {
      byRest = new Map();
      imagined.set(low, byRest);
    }
    const known = byRest.get(innerKey);
    if (known) {
      return known;
    }
    const placed = placeOnPosition(board, position, placement);
    let candidates = listGaplessCandidates(placed);
    if (tracksMisfitGaps) {
      candidates = candidates.filter(
        (candidate) => !leavesMisfitGap(board, placed, candidate),
      );
    }
    while (tracksReservedPieces || tracksUnavoidableCells) {
      let rest = candidates;
      if (tracksReservedPieces) {
        rest = dropPlacementsOfReservedPieces(rest);
      }
      if (tracksUnavoidableCells) {
        rest = dropPlacementsOnUnavoidableCells(rest);
      }
      if (rest.length === candidates.length) {
        break;
      }
      candidates = rest;
    }
    const seen = { ...placed, candidates };
    const next: ImaginedPosition = {
      ...seen,
      hasDeadSpot: !isFilledPosition(seen) && hasDeadSpot(seen),
      forcedPlacements: null,
      followCount: Number.POSITIVE_INFINITY,
      searchedFollowCount: 0,
      branchWeights: [],
    };
    byRest.set(innerKey, next);
    return next;
  }

  function listPlacementsByPiece({
    remaining,
    candidates,
  }: PackingPuzzleReadingPosition): Uint16Array[] {
    return Array.from({ length: board.pieceCount }, (_, piece) => piece)
      .filter((piece) => (remaining & (1 << piece)) !== 0)
      .map((piece) =>
        candidates.filter((candidate) => placementPieces[candidate] === piece),
      );
  }

  /** `minimum`〜`maximum` 通りの置き方が残る所。同じ置き方が残る所は1つにまとめる。 */
  function listSpotsBySize(
    position: PackingPuzzleReadingPosition,
    minimum: number,
    maximum: number,
  ): Uint16Array[] {
    const { low, high, candidates } = position;
    const spots = new Map<string, Uint16Array>();
    countCandidatesByCell(board, candidates).forEach((count, cell) => {
      if (count >= minimum && count <= maximum && hasCell(low, high, cell)) {
        const spot = listCandidatesOnCell(board, candidates, cell);
        spots.set(spot.join(), spot);
      }
    });
    for (const spot of listPlacementsByPiece(position)) {
      if (spot.length >= minimum && spot.length <= maximum) {
        spots.set(spot.join(), spot);
      }
    }
    return [...spots.values()];
  }

  function getForcedPlacements(position: ImaginedPosition): readonly number[] {
    position.forcedPlacements ??= listSpotsBySize(position, 1, 1).map(
      ([placement]) => placement!,
    );
    return position.forcedPlacements;
  }

  /** 1通りしか残らない所へ続けて置き、入るもののない所が残るまでに置く数の最小。`limit` 個までに残らなければ無限大。 */
  function countFollowsToDeadEnd(
    position: ImaginedPosition,
    limit: number,
  ): number {
    if (position.hasDeadSpot) {
      return 0;
    }
    if (limit <= 0 || isFilledPosition(position)) {
      return Number.POSITIVE_INFINITY;
    }
    if (
      position.searchedFollowCount < limit &&
      position.followCount === Number.POSITIVE_INFINITY
    ) {
      let shortest = Number.POSITIVE_INFINITY;
      for (const placement of getForcedPlacements(position)) {
        const followCount =
          1 +
          countFollowsToDeadEnd(
            imagine(position, placement),
            Math.min(limit, shortest - 1) - 1,
          );
        shortest = Math.min(shortest, followCount);
      }
      position.followCount = shortest;
      position.searchedFollowCount = limit;
    }
    return position.followCount <= limit
      ? position.followCount
      : Number.POSITIVE_INFINITY;
  }

  /**
   * 残りが `branchLimit` 通りまでの所のどれかで、どれを置いてもその先の一本道が行き詰まるときの、置く数の合計の最小。
   * 1通りしか残らない所へ続けて置いてから枝分かれを比べてもよい。始めから枝の先までに置く数は `limit` 個まで。
   */
  function weighBranches(position: ImaginedPosition, limit: number): number {
    if (limit <= 0 || isFilledPosition(position)) {
      return Number.POSITIVE_INFINITY;
    }
    const known = position.branchWeights[limit];
    if (known !== undefined) {
      return known;
    }
    let lightest = Number.POSITIVE_INFINITY;
    for (const spot of listSpotsBySize(position, 2, branchLimit)) {
      let weight = 0;
      for (const placement of spot) {
        weight +=
          1 + countFollowsToDeadEnd(imagine(position, placement), limit - 1);
        if (weight >= lightest) {
          break;
        }
      }
      lightest = Math.min(lightest, weight);
    }
    for (const placement of getForcedPlacements(position)) {
      lightest = Math.min(
        lightest,
        1 + weighBranches(imagine(position, placement), limit - 1),
      );
    }
    position.branchWeights[limit] = lightest;
    return lightest;
  }

  /** `depth` までの読みで、置くと行き詰まると言えるときの、最も浅い読み。 */
  function refute(
    position: PackingPuzzleReadingPosition,
    placement: number,
    depth: PackingPuzzleReadingDepth,
  ): Refutation | null {
    if (leavesUnfillableGap(board, position, placement)) {
      return { depth: 0, weight: 0 };
    }
    if (depth < 1) {
      return null;
    }
    const next = imagine(position, placement);
    if (next.hasDeadSpot) {
      return { depth: 1, weight: 0 };
    }
    if (depth < 2) {
      return null;
    }
    const followCount = countFollowsToDeadEnd(
      next,
      depth === 2 ? 1 : followLimit,
    );
    if (followCount !== Number.POSITIVE_INFINITY) {
      return { depth: followCount === 1 ? 2 : 3, weight: followCount };
    }
    if (depth < 4) {
      return null;
    }
    const weight = weighBranches(next, followLimit);
    return weight === Number.POSITIVE_INFINITY ? null : { depth: 4, weight };
  }

  function listSpots(position: PackingPuzzleReadingPosition): Uint16Array[] {
    const { low, high, candidates } = position;
    const spots: Uint16Array[] = [];
    for (let cell = 0; cell < board.rowCount * board.columnCount; cell += 1) {
      if (hasCell(low, high, cell)) {
        spots.push(listCandidatesOnCell(board, candidates, cell));
      }
    }
    return [...spots, ...listPlacementsByPiece(position)];
  }

  function readSpot(
    position: PackingPuzzleReadingPosition,
    spot: Uint16Array,
    unreserved: ReadonlySet<number>,
    depth: PackingPuzzleReadingDepth,
  ): PackingPuzzleSpotReading | null {
    let weight = 0;
    let lookaheadCount = 0;
    for (const placement of spot) {
      if (isAnswer(placement)) {
        continue;
      }
      const refutation = refute(position, placement, depth);
      if (refutation === null) {
        return null;
      }
      // ほかの所に取られるピースの置き方は、1個ずつ置いてみなくてもまとめて外せる。
      if (refutation.depth > 0 && unreserved.has(placement)) {
        weight += 1 + refutation.weight;
        lookaheadCount += 1;
      }
    }
    return { weight, lookaheadCount, candidateCount: spot.length };
  }

  /** 最も浅い読みで決まる置き方を、ピースごとに最も軽い所の読みを添えて、軽い順に並べる。 */
  function findSettledPlacements(
    position: PackingPuzzleReadingPosition,
  ): Pick<PackingPuzzleReadingStep, "depth" | "spots"> | null {
    const spots = listSpots(position);
    const unreserved = new Set(
      dropPlacementsOfReservedPieces(listGaplessCandidates(position)),
    );
    for (const depth of readingDepths) {
      const lightest = new Map<
        number,
        PackingPuzzleReadingStep["spots"][number]
      >();
      for (const spot of spots) {
        const reading = readSpot(position, spot, unreserved, depth);
        if (reading === null) {
          continue;
        }
        const placement = spot.find(isAnswer)!;
        const known = lightest.get(placement);
        if (!known || compareSpotReadings(reading, known) < 0) {
          lightest.set(placement, { ...reading, placement });
        }
      }
      if (lightest.size > 0) {
        return {
          depth,
          spots: [...lightest.values()].toSorted(compareSpotReadings),
        };
      }
    }
    return null;
  }

  return { refute, findSettledPlacements };
}

function forEachCell(
  word: number,
  offset: number,
  visit: (cell: number) => void,
): void {
  for (let bits = word; bits !== 0; bits &= bits - 1) {
    visit(offset + 31 - Math.clz32(bits & -bits));
  }
}

/**
 * 理由をつけて置き場所を1つに絞れる所を、浅い読みから順に探して解く。決まる所は全部同時に置き、解く順に依らせない。
 * 外した置き方は次の回へ覚えておかない（このゲームには印を付ける機能が無いため）。
 */
export function tracePackingPuzzleHumanSolve(
  board: PackingPuzzleReadingBoard,
  readerOptions: PackingPuzzleReader = standardPackingPuzzleReader,
): PackingPuzzleReadingTrace {
  const reader = createPackingPuzzleReader(board, readerOptions);
  const steps: PackingPuzzleReadingStep[] = [];
  let position = createInitialReadingPosition(board);
  while (!isFilledPosition(position)) {
    const found = reader.findSettledPlacements(position);
    const remainingPieceCount = countBits(position.remaining);
    if (found === null) {
      return { steps, stuckPieceCount: remainingPieceCount };
    }
    steps.push({ ...found, remainingPieceCount });
    for (const { placement } of found.spots) {
      position = placeOnPosition(board, position, placement);
    }
  }
  return { steps, stuckPieceCount: 0 };
}

export const _private = {
  standardPackingPuzzleReader,
  createPackingPuzzleReader,
};
