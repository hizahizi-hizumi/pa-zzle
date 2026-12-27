import {
  readBandArrangements,
  readBandRoom,
  readBandTrees,
  type TentsBandReading,
} from "@/games/tents/problem/generation/band-reading";
import {
  countCells,
  emptyCellSet,
  hasSingleCell,
  listCells,
} from "@/games/tents/problem/generation/cell-set";
import { findTentsPairing } from "@/games/tents/problem/generation/pairing";
import {
  createInitialReadingState,
  getCellsAt,
  getUndecidedCells,
  type TentsReadingBoard,
  type TentsReadingState,
} from "@/games/tents/problem/generation/reading-board";

/**
 * 見て分かる所（基本の読み）が無くなったときに使う読み。浅い順。
 * - `pairing`: どのテントがどの木のものかを、決まる所から順に決める。
 * - `next-step`: 張ると、近くの木の張れる所か、1本の行・列に張れる数が足りなくなる。
 * - `line-count`: 1本の行・列で、数字を、そこに張る木の本数・置き方と合わせる。
 * - `adjacent-line-count`: 続く2本をまとめて、張れる数と木の本数を数える。
 * - `wide-band-count`: 続く3本以上をまとめて、木の本数を数える。
 * - `adjacent-line-arrangement`: 続く2本の置き方をすべて、木の組と合わせて調べる。
 * - `two-step`・`three-step`・`four-step`: 張る（張らない）と決めて、基本と組の読みを1〜3回進めると行き詰まる。
 */
export const tentsReadings = [
  "pairing",
  "next-step",
  "line-count",
  "adjacent-line-count",
  "wide-band-count",
  "adjacent-line-arrangement",
  "two-step",
  "three-step",
  "four-step",
] as const;

export type TentsReading = (typeof tentsReadings)[number];

const followedRoundsByReading = {
  "two-step": 1,
  "three-step": 2,
  "four-step": 3,
} as const;

/**
 * 見て分かる所が無くなり、立ち止まって読む所（手詰まり）。
 * - `usesPairing`: 組の手詰まりに数える読みで進んだか。`pairing`・`line-count`・`wide-band-count`・`adjacent-line-arrangement` と、
 *   木の本数が効いた `adjacent-line-count` が当たる。
 * - `matchedTentCount`: 1つの結論を出すのに合わせるテントの数。効いた読みのうち、いちばん少ないもの。
 */
export type TentsStall = {
  reading: TentsReading;
  undecidedCellCount: number;
  decidedCellCount: number;
  usesPairing: boolean;
  matchedTentCount: number;
};

/** `entryRatio` は、木の隣のマスのうち、最初の基本の読み1回で決まる割合。 */
export type TentsHumanSolveTrace = {
  status: "solved" | "stuck" | "contradiction";
  state: TentsReadingState;
  stalls: readonly TentsStall[];
  basicRoundCount: number;
  entryRatio: number;
};

type ReadingResult = TentsReadingState &
  Pick<TentsStall, "usesPairing" | "matchedTentCount">;

/** テントのまわりを張らない印にする。くっついたテントがあれば `null`。 */
export function surroundTentsWithGrass(
  board: TentsReadingBoard,
  { tents, grass }: TentsReadingState,
): TentsReadingState | null {
  const surrounded = listCells(tents).reduce(
    (cells, tent) => cells | getCellsAt(board.surroundingCells, tent),
    grass,
  );
  return (tents & surrounded) === 0n ? { tents, grass: surrounded } : null;
}

/** 数字を超えるか届かない行・列、または張れる所の無い木があるか。 */
export function hasVisibleDeadEnd(
  { lines, lineTentCounts, treeIndices, adjacentCells }: TentsReadingBoard,
  { tents, grass }: TentsReadingState,
): boolean {
  return (
    lines.some((cells, line) => {
      const tentCount = lineTentCounts[line] ?? 0;
      const placedCount = countCells(cells & tents);
      return placedCount > tentCount || countCells(cells & ~grass) < tentCount;
    }) ||
    treeIndices.some(
      (tree) => (getCellsAt(adjacentCells, tree) & ~grass) === 0n,
    )
  );
}

/** 見れば分かる所。数字のそろった行・列、残り全部がテントの行・列、張れる所が1つの木。 */
export function readBasics(
  board: TentsReadingBoard,
  state: TentsReadingState,
): TentsReadingState | null {
  const undecided = getUndecidedCells(board, state);
  let tents = emptyCellSet;
  let grass = emptyCellSet;
  board.lines.forEach((cells, line) => {
    const open = cells & undecided;
    if (open === 0n) {
      return;
    }
    const remaining =
      (board.lineTentCounts[line] ?? 0) - countCells(cells & state.tents);
    if (remaining === 0) {
      grass |= open;
    } else if (countCells(open) === remaining) {
      tents |= open;
    }
  });
  for (const tree of board.treeIndices) {
    const adjacent = getCellsAt(board.adjacentCells, tree);
    const open = adjacent & undecided;
    if ((adjacent & state.tents) === 0n && hasSingleCell(open)) {
      tents |= open;
    }
  }
  return (tents & grass) === 0n ? { tents, grass } : null;
}

export function readPairing(
  board: TentsReadingBoard,
  state: TentsReadingState,
): TentsReadingState | null {
  const pairing = findTentsPairing(board, state);
  if (!pairing) {
    return null;
  }
  const openTreeCells = board.treeIndices
    .filter(
      (tree) => (getCellsAt(board.cells, tree) & pairing.settledTrees) === 0n,
    )
    .reduce(
      (cells, tree) => cells | getCellsAt(board.adjacentCells, tree),
      emptyCellSet,
    );
  return {
    tents: pairing.requiredCells & ~state.tents,
    grass: getUndecidedCells(board, state) & ~openTreeCells,
  };
}

/** 張ると、まだの木の張れる所が全部まわりに入ってしまうマス。 */
function readTreeBlocking(
  board: TentsReadingBoard,
  state: TentsReadingState,
  usesPairing: boolean,
): TentsReadingState | null {
  const pairing = usesPairing ? findTentsPairing(board, state) : undefined;
  if (pairing === null) {
    return null;
  }
  const { settledTrees, pairedTents } = pairing ?? {
    settledTrees: emptyCellSet,
    pairedTents: emptyCellSet,
  };
  const undecided = getUndecidedCells(board, state);
  let grass = emptyCellSet;
  for (const tree of board.treeIndices) {
    const spots =
      getCellsAt(board.adjacentCells, tree) & ~state.grass & ~pairedTents;
    if (
      (getCellsAt(board.cells, tree) & settledTrees) !== 0n ||
      (spots & state.tents) !== 0n
    ) {
      continue;
    }
    grass |= listCells(spots).reduce(
      (cells, spot) => cells & getCellsAt(board.surroundingCells, spot),
      undecided & ~spots,
    );
  }
  return { tents: emptyCellSet, grass };
}

/** 仮に決めた所から基本（と組）の読みを `roundCount` 回進める間に、行き詰まるか。 */
function leadsToDeadEnd(
  board: TentsReadingBoard,
  assumed: TentsReadingState,
  roundCount: number,
  usesPairing: boolean,
): boolean {
  let state = assumed;
  for (let round = 0; ; round += 1) {
    const surrounded = surroundTentsWithGrass(board, state);
    if (!surrounded || hasVisibleDeadEnd(board, surrounded)) {
      return true;
    }
    const pairing = usesPairing
      ? readPairing(board, surrounded)
      : { tents: emptyCellSet, grass: emptyCellSet };
    if (!pairing) {
      return true;
    }
    if (round === roundCount) {
      return false;
    }
    const basics = readBasics(board, surrounded);
    if (!basics) {
      return true;
    }
    const tents = basics.tents | pairing.tents;
    const grass = basics.grass | pairing.grass;
    if ((tents & grass) !== 0n) {
      return true;
    }
    if ((tents | grass) === 0n) {
      return false;
    }
    state = {
      tents: surrounded.tents | tents,
      grass: surrounded.grass | grass,
    };
  }
}

function readLookahead(
  board: TentsReadingBoard,
  state: TentsReadingState,
  roundCount: number,
  usesPairing: boolean,
): TentsReadingState {
  let tents = emptyCellSet;
  let grass = emptyCellSet;
  for (const cellIndex of listCells(getUndecidedCells(board, state))) {
    const cell = getCellsAt(board.cells, cellIndex);
    const pitched = { tents: state.tents | cell, grass: state.grass };
    const skipped = { tents: state.tents, grass: state.grass | cell };
    if (leadsToDeadEnd(board, pitched, roundCount, usesPairing)) {
      grass |= cell;
    } else if (leadsToDeadEnd(board, skipped, roundCount, usesPairing)) {
      tents |= cell;
    }
  }
  return { tents, grass };
}

function decidesCells({ tents, grass }: TentsReadingState): boolean {
  return (tents | grass) !== 0n;
}

/** 同じ局面を見て同時に当てた読みをまとめる。 */
function mergeBandReadings(
  readings: readonly (TentsBandReading | null)[],
  usesPairing: boolean,
): ReadingResult | null {
  let tents = emptyCellSet;
  let grass = emptyCellSet;
  const matchedTentCounts: number[] = [];
  for (const reading of readings) {
    if (!reading) {
      return null;
    }
    tents |= reading.tents;
    grass |= reading.grass;
    matchedTentCounts.push(...reading.matchedTentCounts);
  }
  return {
    tents,
    grass,
    usesPairing,
    matchedTentCount: Math.min(...matchedTentCounts),
  };
}

function applyReading(
  board: TentsReadingBoard,
  state: TentsReadingState,
  reading: TentsReading,
  allowsPairing: boolean,
): ReadingResult | null {
  switch (reading) {
    case "pairing": {
      const paired = readPairing(board, state);
      return paired && { ...paired, usesPairing: true, matchedTentCount: 1 };
    }
    case "next-step": {
      const blocking = readTreeBlocking(board, state, allowsPairing);
      return mergeBandReadings(
        [
          blocking && {
            ...blocking,
            matchedTentCounts: decidesCells(blocking) ? [1] : [],
          },
          readBandRoom(board, state, 1),
        ],
        false,
      );
    }
    case "line-count":
      return mergeBandReadings(
        [
          readBandTrees(board, state, 1),
          readBandArrangements(board, state, 1, true),
        ],
        true,
      );
    case "adjacent-line-count": {
      const room = readBandRoom(board, state, 2);
      if (!allowsPairing) {
        return mergeBandReadings([room], false);
      }
      const trees = readBandTrees(board, state, 2);
      return mergeBandReadings(
        [room, trees],
        trees !== null && decidesCells(trees),
      );
    }
    case "wide-band-count":
      return mergeBandReadings(
        Array.from({ length: board.size - 3 }, (_, index) =>
          readBandTrees(board, state, index + 3),
        ),
        true,
      );
    case "adjacent-line-arrangement":
      return mergeBandReadings(
        [readBandArrangements(board, state, 2, allowsPairing)],
        allowsPairing,
      );
    case "two-step":
    case "three-step":
    case "four-step":
      return {
        ...readLookahead(
          board,
          state,
          followedRoundsByReading[reading],
          allowsPairing,
        ),
        usesPairing: false,
        matchedTentCount: 1,
      };
  }
}

type HumanSolveOptions = {
  /** 使う読み。並べた順に試し、最初に何かが決まった読みだけを盤面全体へ当てる。 */
  readings?: readonly TentsReading[];
  /** `false` なら、木とテントが1つずつ組になることを使わない。 */
  allowsPairing?: boolean;
  startState?: TentsReadingState;
};

/** 基本の読みを使い切り、止まるたびに `readings` の浅い読みから1つずつ当てて解く。 */
export function traceTentsHumanSolve(
  board: TentsReadingBoard,
  {
    readings = tentsReadings,
    allowsPairing = true,
    startState = createInitialReadingState(board),
  }: HumanSolveOptions = {},
): TentsHumanSolveTrace {
  const stalls: TentsStall[] = [];
  let state = startState;
  let basicRoundCount = 0;
  let entryRatio: number | null = null;

  function finish(
    status: TentsHumanSolveTrace["status"],
  ): TentsHumanSolveTrace {
    return {
      status,
      state,
      stalls,
      basicRoundCount,
      entryRatio: entryRatio ?? 1,
    };
  }

  while (true) {
    const surrounded = surroundTentsWithGrass(board, state);
    if (!surrounded || hasVisibleDeadEnd(board, surrounded)) {
      return finish("contradiction");
    }
    state = surrounded;
    const undecided = getUndecidedCells(board, state);
    if (undecided === 0n) {
      const pairable = !allowsPairing || findTentsPairing(board, state);
      return finish(pairable ? "solved" : "contradiction");
    }

    const basics = readBasics(board, state);
    if (!basics) {
      return finish("contradiction");
    }
    entryRatio ??= measureDecidedRatio(board, state, basics);
    if (decidesCells(basics)) {
      basicRoundCount += 1;
      state = {
        tents: state.tents | basics.tents,
        grass: state.grass | basics.grass,
      };
      continue;
    }

    let progressed = false;
    for (const reading of readings) {
      const result = applyReading(board, state, reading, allowsPairing);
      if (!result || (result.tents & result.grass) !== 0n) {
        return finish("contradiction");
      }
      if (!decidesCells(result)) {
        continue;
      }
      stalls.push({
        reading,
        undecidedCellCount: countCells(undecided),
        decidedCellCount: countCells(result.tents | result.grass),
        usesPairing: result.usesPairing,
        matchedTentCount: result.matchedTentCount,
      });
      state = {
        tents: state.tents | result.tents,
        grass: state.grass | result.grass,
      };
      progressed = true;
      break;
    }
    if (!progressed) {
      return finish("stuck");
    }
  }
}

function measureDecidedRatio(
  board: TentsReadingBoard,
  state: TentsReadingState,
  { tents, grass }: TentsReadingState,
): number {
  const decided = surroundTentsWithGrass(board, {
    tents: state.tents | tents,
    grass: state.grass | grass,
  });
  const treesideCount = countCells(board.treesideCells);
  return decided
    ? (treesideCount - countCells(getUndecidedCells(board, decided))) /
        treesideCount
    : 1;
}

/** 組を使う読みを外し、2手先までの残りの読みで解けるか。 */
export function isTentsSolvableWithoutPairing(
  board: TentsReadingBoard,
): boolean {
  const { status } = traceTentsHumanSolve(board, {
    allowsPairing: false,
    readings: [
      "next-step",
      "adjacent-line-count",
      "adjacent-line-arrangement",
      "two-step",
    ],
  });
  return status === "solved";
}

/** 通しで解かずに、`entryRatio` だけを求める。 */
export function measureTentsEntryRatio(board: TentsReadingBoard): number {
  const state = createInitialReadingState(board);
  const basics = readBasics(board, state);
  return basics ? measureDecidedRatio(board, state, basics) : 1;
}
