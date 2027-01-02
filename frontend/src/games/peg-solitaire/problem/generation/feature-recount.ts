import {
  type PegSolitaireDifficultyFeatures,
  SHALLOW_READING_DEPTH,
} from "@/games/peg-solitaire/problem/difficulty-analysis";
import { MAXIMUM_READING_DEPTH } from "@/games/peg-solitaire/problem/generation/position-reader";
import type { ReadingStyleId } from "@/games/peg-solitaire/problem/generation/reading-styles";
import type { PegSolitaireProblem } from "@/games/peg-solitaire/problem/problem";
import {
  findPegSolitaireHole,
  type PegSolitairePegs,
  type PegSolitairePosition,
} from "@/games/peg-solitaire/puzzle/board";
import {
  isPegSolitaireCleared,
  listPegSolitaireJumps,
  type PegSolitaireJump,
} from "@/games/peg-solitaire/puzzle/rules";
import { applyPegSolitaireJump } from "@/games/peg-solitaire/puzzle/transitions";

/** 跳べる手と、跳んだ後の並び。 */
type Move = { jump: PegSolitaireJump; pegs: PegSolitairePegs };

/** 小さいほど先に選びたくなる量を、先に比べるものから並べる。 */
type Naturalness = (before: PegSolitairePegs, move: Move) => readonly number[];

type Playthrough = Pick<
  PegSolitaireDifficultyFeatures,
  "heaviestReadPositionCount" | "trapCount" | "readPositionCount"
>;

const noReading: Playthrough = {
  heaviestReadPositionCount: 0,
  trapCount: 0,
  readPositionCount: 0,
};

const directions = [
  { row: 0, column: 1 },
  { row: 1, column: 0 },
  { row: 0, column: -1 },
  { row: -1, column: 0 },
];

function memoize<Value>(
  measure: (pegs: PegSolitairePegs) => Value,
): (pegs: PegSolitairePegs) => Value {
  const values = new Map<string, Value>();
  return function measureOnce(pegs) {
    const key = pegs.map(Number).join("");
    const known = values.get(key);
    if (known !== undefined) {
      return known;
    }
    const value = measure(pegs);
    values.set(key, value);
    return value;
  };
}

function compareInOrder(
  left: readonly number[],
  right: readonly number[],
): number {
  return (
    left
      .map((value, index) => value - right[index]!)
      .find((difference) => difference !== 0) ?? 0
  );
}

function getDistance(
  first: PegSolitairePosition,
  second: PegSolitairePosition,
): number {
  return (
    Math.abs(first.row - second.row) + Math.abs(first.column - second.column)
  );
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function getSpan(values: readonly number[]): number {
  return Math.max(...values) - Math.min(...values) + 1;
}

/**
 * 問題の特徴を、`analyzePegSolitaireDifficulty` とは別の手順で数え直す。盤の行と列と、遊ぶときに使う `puzzle/` だけから求め、
 * 分析の途中の量は使わない。遅いので、問題集の確かめ直しだけに使う。解けない問題と、読む手数の上限まで読んでも解き切れない問題は null。
 */
export function recountPegSolitaireFeatures({
  board,
  initialPegs,
}: PegSolitaireProblem): PegSolitaireDifficultyFeatures | null {
  const lines = board.holes.flatMap(({ row, column }, from) =>
    directions.flatMap((direction) => {
      const [over, to] = [1, 2].map((distance) =>
        findPegSolitaireHole(board, {
          row: row + direction.row * distance,
          column: column + direction.column * distance,
        }),
      );
      return over == null || to == null ? [] : [{ from, over, to }];
    }),
  );

  function listPegs(pegs: PegSolitairePegs): PegSolitairePosition[] {
    return board.holes.filter((_, holeIndex) => pegs[holeIndex]);
  }

  function countLonely(pegs: PegSolitairePegs): number {
    const cells = listPegs(pegs);
    return cells.filter((cell) =>
      cells.every(
        (other) =>
          other === cell ||
          Math.abs(other.row - cell.row) > 1 ||
          Math.abs(other.column - cell.column) > 1,
      ),
    ).length;
  }

  function sumDistances(pegs: PegSolitairePegs): number {
    const cells = listPegs(pegs);
    return sum(
      cells.flatMap((cell, index) =>
        cells.slice(0, index).map((other) => getDistance(cell, other)),
      ),
    );
  }

  const naturalness: Record<ReadingStyleId, Naturalness> = {
    natural: (_, { pegs }) => [countLonely(pegs), sumDistances(pegs)],
    gather: (_, { pegs }) => [sumDistances(pegs)],
    lonely: (_, { pegs }) => [countLonely(pegs)],
    nearest: (_, { pegs }) => {
      const cells = listPegs(pegs);
      const nearestDistances = cells.map((cell) =>
        cells
          .filter((other) => other !== cell)
          .map((other) => getDistance(cell, other))
          .reduce((nearest, distance) => Math.min(nearest, distance), 99),
      );
      return [
        cells.length === 1 ? 0 : sum(nearestDistances),
        sumDistances(pegs),
      ];
    },
    frame: (_, { pegs }) => {
      const cells = listPegs(pegs);
      return [
        getSpan(cells.map(({ row }) => row)) *
          getSpan(cells.map(({ column }) => column)),
      ];
    },
    pairs: (_, { pegs }) => {
      const cells = listPegs(pegs);
      return [
        -sum(
          cells.map(
            (cell, index) =>
              cells
                .slice(0, index)
                .filter((other) => getDistance(cell, other) === 1).length,
          ),
        ),
      ];
    },
    moves: (_, { pegs }) => [-listMoves(pegs).length],
    movers: (_, { pegs }) => [
      -new Set(listMoves(pegs).map(({ jump }) => jump.from)).size,
      sumDistances(pegs),
    ],
    edge: (_, { pegs }) => [
      listPegs(pegs).filter(({ row, column }) =>
        directions.some(
          (direction) =>
            findPegSolitaireHole(board, {
              row: row + direction.row,
              column: column + direction.column,
            }) === null,
        ),
      ).length,
      sumDistances(pegs),
    ],
    outer: (before, { jump }) => [
      -sum(
        listPegs(before).map((cell) =>
          getDistance(cell, board.holes[jump.from]!),
        ),
      ),
    ],
  };

  const listMoves = memoize((pegs): Move[] =>
    listPegSolitaireJumps(board, pegs).map((jump) => ({
      jump,
      pegs: applyPegSolitaireJump(pegs, jump),
    })),
  );

  /** 跳んだペグも跳び越したペグも元の所に残るとして、全部のペグが1つのまとまりにつながるか。 */
  function canMeet(pegs: PegSolitairePegs): boolean {
    let groups = board.holes.flatMap((_, holeIndex) =>
      pegs[holeIndex] ? [new Set([holeIndex])] : [],
    );
    let joining = true;
    while (joining) {
      joining = false;
      for (const { from, over, to } of lines) {
        const touching = groups.filter((group) =>
          [from, over, to].some((holeIndex) => group.has(holeIndex)),
        );
        const reaches = [from, over].every((holeIndex) =>
          touching.some((group) => group.has(holeIndex)),
        );
        if (!reaches || (touching.length === 1 && touching[0]!.has(to))) {
          continue;
        }
        groups = [
          ...groups.filter((group) => !touching.includes(group)),
          new Set([to, ...touching.flatMap((group) => [...group])]),
        ];
        joining = true;
      }
    }
    return groups.length === 1;
  }

  /** 負けが見えるまでに続く跳びの、最も多い回数。1つにできる並びでは無限大。 */
  const measureLoss = memoize((pegs): number => {
    if (isPegSolitaireCleared(pegs)) {
      return Number.POSITIVE_INFINITY;
    }
    const followings = listMoves(pegs).map((move) => measureLoss(move.pegs));
    if (followings.includes(Number.POSITIVE_INFINITY)) {
      return Number.POSITIVE_INFINITY;
    }
    return followings.length === 0 || !canMeet(pegs)
      ? 0
      : Math.max(...followings) + 1;
  });

  function isLost(pegs: PegSolitairePegs): boolean {
    return Number.isFinite(measureLoss(pegs));
  }

  function countSeenPositions(traps: readonly Move[]): number {
    const seen = new Set<string>();
    const waiting = traps.map(({ pegs }) => pegs);
    for (let pegs = waiting.pop(); pegs; pegs = waiting.pop()) {
      const key = pegs.map(Number).join("");
      if (!seen.has(key)) {
        seen.add(key);
        waiting.push(
          ...(measureLoss(pegs) > 0
            ? listMoves(pegs).map((move) => move.pegs)
            : []),
        );
      }
    }
    return seen.size;
  }

  /** `depth` 手先まで読む人の読みの量。必ずは1つにできなければ null。 */
  function playThrough(
    styleId: ReadingStyleId,
    depth: number,
  ): Playthrough | null {
    const measureNaturalness = naturalness[styleId];
    const play = memoize((pegs): { reading: Playthrough | null } => {
      if (isPegSolitaireCleared(pegs)) {
        return { reading: noReading };
      }
      const moves = listMoves(pegs).map((move) => ({
        ...move,
        loss: measureLoss(move.pegs),
        rank: measureNaturalness(pegs, move),
      }));
      const unrefuted = moves
        .filter(({ loss }) => loss >= depth)
        .sort((left, right) => compareInOrder(left.rank, right.rank));
      const best = unrefuted[0]!.rank;
      const choices = unrefuted.filter(
        ({ rank }) => compareInOrder(rank, best) === 0,
      );
      if (choices.some((choice) => isLost(choice.pegs))) {
        return { reading: null };
      }
      const followings = choices.map((choice) => play(choice.pegs).reading);
      const readings = followings.filter((reading) => reading !== null);
      if (readings.length < followings.length) {
        return { reading: null };
      }
      const traps = moves.filter(
        ({ loss, rank }) =>
          loss > 0 && loss < depth && compareInOrder(rank, best) <= 0,
      );
      const seenCount = countSeenPositions(traps);
      return {
        reading: {
          heaviestReadPositionCount: Math.max(
            seenCount,
            ...readings.map((reading) => reading.heaviestReadPositionCount),
          ),
          trapCount:
            Number(traps.length > 0) +
            Math.min(...readings.map((reading) => reading.trapCount)),
          readPositionCount:
            seenCount +
            Math.max(...readings.map((reading) => reading.readPositionCount)),
        },
      };
    });
    return play(initialPegs).reading;
  }

  function findShallowestPlay(
    styleId: ReadingStyleId,
  ): { depth: number; reading: Playthrough } | null {
    for (let depth = 0; depth <= MAXIMUM_READING_DEPTH; depth += 1) {
      const reading = playThrough(styleId, depth);
      if (reading !== null) {
        return { depth, reading };
      }
    }
    return null;
  }

  /** `depth` 手先まで読み、残った手から選ぶ人が1つにできる割合。見方を渡さなければ、どの手も同じ確率で選ぶ。 */
  function measureClearRatio(styleId: ReadingStyleId | null, depth: number) {
    const measure = memoize((pegs): number => {
      if (isPegSolitaireCleared(pegs)) {
        return 1;
      }
      const ranked = listMoves(pegs)
        .filter((move) => measureLoss(move.pegs) >= depth)
        .map((move) => ({
          pegs: move.pegs,
          rank: styleId === null ? [] : naturalness[styleId](pegs, move),
        }))
        .sort((left, right) => compareInOrder(left.rank, right.rank));
      const choices = ranked.filter(
        ({ rank }) => compareInOrder(rank, ranked[0]!.rank) === 0,
      );
      return choices.length === 0
        ? 0
        : sum(
            choices.map((choice) =>
              isLost(choice.pegs) ? 0 : measure(choice.pegs),
            ),
          ) / choices.length;
    });
    return measure(initialPegs);
  }

  if (isLost(initialPegs)) {
    return null;
  }
  const natural = findShallowestPlay("natural");
  if (natural === null) {
    return null;
  }
  const styleIds = Object.keys(naturalness) as ReadingStyleId[];
  const otherDepths = new Map(
    styleIds
      .filter((styleId) => styleId !== "natural")
      .map((styleId) => [
        styleId,
        findShallowestPlay(styleId)?.depth ?? Number.POSITIVE_INFINITY,
      ]),
  );
  const openings = listMoves(initialPegs);
  return {
    ...natural.reading,
    pegCount: listPegs(initialPegs).length,
    readingDepth: natural.depth,
    gatherReadingDepth: otherDepths.get("gather")!,
    shallowestOtherReadingDepth: Math.min(...otherDepths.values()),
    shallowReaderClearRatio: Math.max(
      ...[...styleIds, null].map((styleId) =>
        measureClearRatio(styleId, SHALLOW_READING_DEPTH),
      ),
    ),
    randomClearRatio: measureClearRatio(null, 0),
    openingJumpCount: openings.length,
    losingOpeningJumpCount: openings.filter((move) => isLost(move.pegs)).length,
  };
}
