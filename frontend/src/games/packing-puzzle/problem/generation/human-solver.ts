import {
  countBits,
  countCandidatesByCell,
  createInitialReadingPosition,
  hasCell,
  isFilledPosition,
  leavesUnfillableGap,
  listCandidatesOnCell,
  type PackingPuzzleReadingBoard,
  type PackingPuzzleReadingPosition,
  placeOnPosition,
} from "@/games/packing-puzzle/problem/generation/reading-board";

/**
 * 正しくない置き方を外すのに要る読みの深さ。
 * - 0: 見て分かる。置くと、残りのピースのマス数の和で作れない広さの空きが残る。
 * - 1: 1手先。置いた後に、どのピースも入らない所か、置く所の無いピースが残る。
 * - 2・3: 2手先・3手先。置いた後の狭い所で、どれを置いても1つ浅い読みまでで行き詰まる。
 */
type PackingPuzzleReadingDepth = 0 | 1 | 2 | 3;

const readingDepths = [0, 1, 2, 3] as const;

/** 頭の中で先を追うときに見る「狭い所」の、入る置き方の数の上限。計算を止めるための値で、人の能力を表さない。 */
const NARROW_SPOT_LIMIT = 6;

/**
 * 1つの所を絞る読み。`weight` は頭の中で置いてみるピースの数、`lookaheadCount` は見て分からない置き方の数、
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
  spots: readonly PackingPuzzleSpotReading[];
};

export type PackingPuzzleReadingTrace = {
  steps: readonly PackingPuzzleReadingStep[];
  /** 3手先まで読んでも決まる所が無くなったときに、残っているピースの数。 */
  stuckPieceCount: number;
};

/**
 * - `together`: 決まる所を全部同時に置く。解く順に依らない。
 * - `lightest-first`: 最も軽い所から1個ずつ置く。
 */
type PackingPuzzleReadingOrder = "together" | "lightest-first";

type Refutation = { depth: number; weight: number };

/** 頭の中で置いた後の局面。`readDepth` まで読んでも行き詰まらなければ `refutation` は `null`。 */
type ImaginedPosition = PackingPuzzleReadingPosition & {
  readDepth: number;
  refutation: Refutation | null;
  narrowSpots: Uint16Array[] | null;
};

const noCandidates = new Uint16Array(0);

type SettledPlacement = PackingPuzzleSpotReading & { placement: number };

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

function createReader(board: PackingPuzzleReadingBoard) {
  const { placementPieces, placementLows, placementHighs, answerPlacements } =
    board;
  const imagined = new Map<number, Map<number, ImaginedPosition>>();

  function isAnswer(placement: number): boolean {
    return answerPlacements[placementPieces[placement]!] === placement;
  }

  function hasNoPlace({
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
    const leavesGap = leavesUnfillableGap(board, position, placement);
    const next: ImaginedPosition = {
      ...(leavesGap
        ? { low, high, remaining, candidates: noCandidates }
        : placeOnPosition(board, position, placement)),
      readDepth: 1,
      refutation: leavesGap ? { depth: 0, weight: 0 } : null,
      narrowSpots: null,
    };
    if (!leavesGap && !isFilledPosition(next) && hasNoPlace(next)) {
      next.refutation = { depth: 1, weight: 0 };
    }
    byRest.set(innerKey, next);
    return next;
  }

  function listNarrowSpots(position: ImaginedPosition): Uint16Array[] {
    if (position.narrowSpots) {
      return position.narrowSpots;
    }
    const { low, high, candidates } = position;
    const counts = countCandidatesByCell(board, candidates);
    const spots: Uint16Array[] = [];
    counts.forEach((count, cell) => {
      if (count > NARROW_SPOT_LIMIT || !hasCell(low, high, cell)) {
        return;
      }
      const spot = listCandidatesOnCell(board, candidates, cell);
      if (
        !spots.some(
          (other) =>
            other.length === spot.length &&
            other.every((candidate, index) => candidate === spot[index]),
        )
      ) {
        spots.push(spot);
      }
    });
    position.narrowSpots = spots;
    return spots;
  }

  /** 狭い所のどれかで、どれを置いても `depth - 1` までの読みで行き詰まるときの、最も軽い読み。 */
  function refuteAtNarrowSpot(
    position: ImaginedPosition,
    depth: number,
  ): Refutation | null {
    let lightest: number | null = null;
    for (const spot of listNarrowSpots(position)) {
      let weight = 0;
      for (const placement of spot) {
        const refutation = refute(imagine(position, placement), depth - 1);
        if (refutation === null) {
          weight = Number.POSITIVE_INFINITY;
          break;
        }
        if (refutation.depth > 0) {
          weight += 1 + refutation.weight;
        }
        if (lightest !== null && weight >= lightest) {
          break;
        }
      }
      if (weight < (lightest ?? Number.POSITIVE_INFINITY)) {
        lightest = weight;
      }
    }
    return lightest === null ? null : { depth, weight: lightest };
  }

  /** この局面が `depth` までの読みで行き詰まると言えるときの、最も浅い読み。 */
  function refute(
    position: ImaginedPosition,
    depth: number,
  ): Refutation | null {
    while (
      position.refutation === null &&
      position.readDepth < depth &&
      !isFilledPosition(position)
    ) {
      position.refutation = refuteAtNarrowSpot(
        position,
        position.readDepth + 1,
      );
      position.readDepth += 1;
    }
    const { refutation } = position;
    return refutation !== null && refutation.depth <= depth ? refutation : null;
  }

  /** 1か所に入る置き方の並び。所は、空きマス（そこを覆う置き方）と、残りのピース（置ける所）の2種類。 */
  function listSpots(position: PackingPuzzleReadingPosition): Uint16Array[] {
    const { low, high, remaining, candidates } = position;
    const spots: Uint16Array[] = [];
    for (let cell = 0; cell < board.rowCount * board.columnCount; cell += 1) {
      if (hasCell(low, high, cell)) {
        spots.push(listCandidatesOnCell(board, candidates, cell));
      }
    }
    for (let piece = 0; piece < board.pieceCount; piece += 1) {
      if ((remaining & (1 << piece)) !== 0) {
        spots.push(
          candidates.filter(
            (candidate) => placementPieces[candidate] === piece,
          ),
        );
      }
    }
    return spots;
  }

  function readSpot(
    position: PackingPuzzleReadingPosition,
    spot: Uint16Array,
    depth: PackingPuzzleReadingDepth,
  ): PackingPuzzleSpotReading | null {
    let weight = 0;
    let lookaheadCount = 0;
    for (const placement of spot) {
      if (isAnswer(placement)) {
        continue;
      }
      const refutation = refute(imagine(position, placement), depth);
      if (refutation === null) {
        return null;
      }
      if (refutation.depth > 0) {
        weight += 1 + refutation.weight;
        lookaheadCount += 1;
      }
    }
    return { weight, lookaheadCount, candidateCount: spot.length };
  }

  /** 最も浅い読みで決まる置き方を、ピースごとに最も軽い所の読みを添えて、軽い順に並べる。 */
  function findSettledPlacements(position: PackingPuzzleReadingPosition): {
    depth: PackingPuzzleReadingDepth;
    settled: SettledPlacement[];
  } | null {
    const spots = listSpots(position);
    for (const depth of readingDepths) {
      const lightest = new Map<number, SettledPlacement>();
      for (const spot of spots) {
        const reading = readSpot(position, spot, depth);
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
          settled: [...lightest.values()].toSorted(
            (first, second) =>
              compareSpotReadings(first, second) ||
              // 同じ軽さなら、置き方のビットを数とみなして小さいものから置く。
              (placementHighs[first.placement]! >>> 0) -
                (placementHighs[second.placement]! >>> 0) ||
              (placementLows[first.placement]! >>> 0) -
                (placementLows[second.placement]! >>> 0),
          ),
        };
      }
    }
    return null;
  }

  return { findSettledPlacements };
}

/**
 * 理由をつけて置き場所を1つに絞れる所を、浅い読みから順に探して解く。
 * 外した置き方は次の回へ覚えておかない（このゲームには印を付ける機能が無いため）。
 */
export function tracePackingPuzzleHumanSolve(
  board: PackingPuzzleReadingBoard,
  order: PackingPuzzleReadingOrder = "together",
): PackingPuzzleReadingTrace {
  const reader = createReader(board);
  const steps: PackingPuzzleReadingStep[] = [];
  let position = createInitialReadingPosition(board);
  while (!isFilledPosition(position)) {
    const found = reader.findSettledPlacements(position);
    const remainingPieceCount = countBits(position.remaining);
    if (found === null) {
      return { steps, stuckPieceCount: remainingPieceCount };
    }
    const { depth, settled } = found;
    steps.push({
      depth,
      remainingPieceCount,
      spots: settled.map(({ weight, lookaheadCount, candidateCount }) => ({
        weight,
        lookaheadCount,
        candidateCount,
      })),
    });
    for (const { placement } of order === "together"
      ? settled
      : settled.slice(0, 1)) {
      position = placeOnPosition(board, position, placement);
    }
  }
  return { steps, stuckPieceCount: 0 };
}
