import type { PearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import type { PearlLoopGrid } from "@/games/pearl-loop/puzzle/grid";

/**
 * 真珠を外すときに、残った真珠だけで解けるかを確かめる読み。
 * - `basic`: 真珠1つと、すぐ前とすぐ次のマスだけを見る。
 * - `loop`・`pair`・`loop-and-pair`: 輪を早く閉じない読みと、真珠の見比べを足す。
 * - `pearl-lookahead`: 仮に決めた先で輪が閉じることを見ずに、2手先まで読む。
 * - `deep-lookahead`: 輪が閉じることも見て、4手先まで読む。
 */
export type PearlRemovalCheck =
  | "basic"
  | "loop"
  | "pair"
  | "loop-and-pair"
  | "pearl-lookahead"
  | "deep-lookahead";

type PearlRemoval = {
  check: PearlRemovalCheck;
  /** 真珠の数が、輪の糸の数のこの割合まで減ったら、外すのをやめる。 */
  keptPearlRatio: number;
};

export type CandidateConditions = PearlRemoval & {
  grid: PearlLoopGrid;
  /** 盤の面のうち、輪の内側にする目安の割合。 */
  insideShare: number;
};

type CandidateStream = {
  grids: readonly PearlLoopGrid[];
  removals: readonly PearlRemoval[];
};

const insideShares = [0.45, 0.52, 0.6] as const;

/** レベルごとに、広さ・真珠の外し方・内側の割合を順に回す。広さは、隣のレベルと1つずつ重ねて広げる。 */
const candidateStreams = {
  "1": {
    grids: [
      { columns: 6, rows: 6 },
      { columns: 6, rows: 8 },
    ],
    removals: [
      { check: "basic", keptPearlRatio: 0.36 },
      { check: "basic", keptPearlRatio: 0.42 },
      { check: "loop", keptPearlRatio: 0.36 },
    ],
  },
  "2": {
    grids: [
      { columns: 6, rows: 8 },
      { columns: 7, rows: 8 },
    ],
    removals: [
      { check: "loop-and-pair", keptPearlRatio: 0 },
      { check: "pair", keptPearlRatio: 0 },
      { check: "loop-and-pair", keptPearlRatio: 0.35 },
    ],
  },
  "3": {
    grids: [
      { columns: 7, rows: 8 },
      { columns: 8, rows: 8 },
    ],
    removals: [
      { check: "loop-and-pair", keptPearlRatio: 0 },
      { check: "loop-and-pair", keptPearlRatio: 0.33 },
    ],
  },
  "4": {
    grids: [
      { columns: 8, rows: 8 },
      { columns: 8, rows: 9 },
    ],
    removals: [
      { check: "pearl-lookahead", keptPearlRatio: 0 },
      { check: "pearl-lookahead", keptPearlRatio: 0.32 },
    ],
  },
  "5": {
    grids: [
      { columns: 8, rows: 9 },
      { columns: 8, rows: 10 },
    ],
    removals: [{ check: "deep-lookahead", keptPearlRatio: 0 }],
  },
} as const satisfies Record<PearlLoopDifficulty, CandidateStream>;

/** 候補番号は、レベルにこの数を掛けた番号から始める。1レベルで調べる候補の上限より広く取る。 */
const CANDIDATE_NUMBER_STRIDE = 10_000_000;

export function getCandidateNumber(
  difficulty: PearlLoopDifficulty,
  index: number,
): number {
  return Number(difficulty) * CANDIDATE_NUMBER_STRIDE + index;
}

function isLevel(value: string): value is PearlLoopDifficulty {
  return Object.hasOwn(candidateStreams, value);
}

/** 生成条件は候補番号だけで決まる。どのレベルの番号でもなければ `null`。 */
export function findCandidateConditions(
  candidateNumber: number,
): CandidateConditions | null {
  const level = String(Math.floor(candidateNumber / CANDIDATE_NUMBER_STRIDE));
  if (!isLevel(level)) {
    return null;
  }
  const { grids, removals }: CandidateStream = candidateStreams[level];
  const index = candidateNumber % CANDIDATE_NUMBER_STRIDE;
  const removalTurn = Math.floor(index / grids.length);
  const shareTurn = Math.floor(removalTurn / removals.length);
  return {
    grid: grids[index % grids.length]!,
    ...removals[removalTurn % removals.length]!,
    insideShare: insideShares[shareTurn % insideShares.length]!,
  };
}
