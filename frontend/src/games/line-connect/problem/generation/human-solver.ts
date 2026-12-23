import type { LineConnectReadingGrid } from "@/games/line-connect/problem/generation/reading-grid";
import {
  LINE_CONNECT_NO_CONFLICT,
  type LineConnectConflictReason,
  type LineConnectReadingOptions,
  LineConnectReadingState,
  lineConnectConflictReasons,
} from "@/games/line-connect/problem/generation/reading-state";
import { traceDecidedLines } from "@/games/line-connect/problem/generation/solution-lines";
import type { LineConnectPair } from "@/games/line-connect/puzzle/board";

/** 手詰まりを抜けた読みの種類。`chain` は、線を何マスもたどった先でつながらなくなると読む。 */
export type LineConnectStallKind = LineConnectConflictReason | "chain";

/**
 * 基本の読みだけでは何も決まらなくなった所（手詰まり）。
 * - `depth`: 仮に決めた後、通り道の決まった線を延ばして読んだ回数。すぐ見えるなら 0。
 * - `candidateCount`: その読みで決まる所の数。
 * - `openCellCount`: そのとき、まだ通り道の決まっていないマスの数。
 */
export type LineConnectStall = {
  kind: LineConnectStallKind;
  depth: number;
  candidateCount: number;
  openCellCount: number;
};

export type LineConnectHumanSolveTrace =
  | {
      status: "solved";
      lines: number[][];
      stalls: LineConnectStall[];
      /** 手詰まりになる前に決まる辺の割合。 */
      entryRatio: number;
    }
  | { status: "stuck"; stalls: LineConnectStall[] }
  | { status: "contradiction" };

export type LineConnectHumanSolveOptions = {
  maximumDepth?: number;
  /** 「答えは1通り」と知っていて、引き替えられる形を除ける人として読む。 */
  usesUniqueness?: boolean;
};

export const LINE_CONNECT_MAXIMUM_READING_DEPTH = 12;

/** まだ決まっていないマスがこの数以下なら、残りを見渡せる終盤なので、読みの量に数えない。 */
export const LINE_CONNECT_ENDGAME_OPEN_CELL_COUNT = 8;

export const lineConnectBasicReading = {
  roundLimit: Number.POSITIVE_INFINITY,
  cutOffCheck: "none",
  checksCrossing: false,
  checksBottleneck: false,
  checksInterchangeable: false,
} as const satisfies LineConnectReadingOptions;

type Refutation = {
  edge: number;
  passes: boolean;
  reason: LineConnectConflictReason;
};

type Scan = { depth: number; refutations: Refutation[] };

/** 未定の辺を1本ずつ仮に決めて、つながらなくなるものを、いちばん浅い深さのものだけ集める。 */
function scanRefutations(
  state: LineConnectReadingState,
  options: LineConnectReadingOptions,
): Scan {
  let depth = options.roundLimit;
  let refutations: Refutation[] = [];
  for (let edge = 0; edge < state.grid.edgeCount; edge += 1) {
    if (state.edgeStates[edge]! >= 0) {
      continue;
    }
    for (const passes of [true, false]) {
      const conflictDepth = tryDecision(state, edge, passes, {
        ...options,
        roundLimit: depth,
      });
      if (conflictDepth === LINE_CONNECT_NO_CONFLICT) {
        continue;
      }
      if (conflictDepth < depth) {
        depth = conflictDepth;
        refutations = [];
      }
      refutations.push({ edge, passes, reason: state.conflictReason });
    }
  }
  return { depth, refutations };
}

/** 仮に決めて読んだ先でつながらなくなるまでの、線を延ばした回数。盤面は決める前に戻す。 */
export function tryDecision(
  state: LineConnectReadingState,
  edge: number,
  passes: boolean,
  options: LineConnectReadingOptions,
): number {
  const { mark } = state;
  state.clearTouched();
  const conflictDepth = state.decide(edge, passes) ? state.advance(options) : 0;
  state.rewind(mark);
  return conflictDepth;
}

/** すぐ見える行き止まり・切り離し・横切り・くびれ、線をたどる連鎖の順に、当てはまる最初の読みを探す。 */
function findNextReading(
  state: LineConnectReadingState,
  maximumDepth: number,
  checksInterchangeable: boolean,
): { kind: LineConnectStallKind; scan: Scan } | null {
  const immediate = {
    roundLimit: 0,
    cutOffCheck: "every-round",
    checksCrossing: true,
    checksBottleneck: false,
    checksInterchangeable,
  } as const satisfies LineConnectReadingOptions;
  const visible = scanRefutations(state, immediate);
  if (visible.refutations.length > 0) {
    const reason = lineConnectConflictReasons.find((candidate) =>
      visible.refutations.some((refutation) => refutation.reason === candidate),
    )!;
    return {
      kind: reason,
      scan: {
        depth: visible.depth,
        refutations: visible.refutations.filter(
          (refutation) => refutation.reason === reason,
        ),
      },
    };
  }
  for (const roundLimit of [0, maximumDepth]) {
    const scan = scanRefutations(state, {
      ...immediate,
      roundLimit,
      checksBottleneck: true,
    });
    if (scan.refutations.length > 0) {
      return { kind: scan.depth === 0 ? "bottleneck" : "chain", scan };
    }
  }
  return null;
}

/**
 * 人の読み方で解く。通り道の数とちがう線どうし・輪の読みを進め、手詰まりのたびに、いちばん易しい読みで見つかるものを
 * 全部同時に当てる。同時に当てるので、見つける順によらず同じ記録になる。
 */
export function traceLineConnectHumanSolve(
  grid: LineConnectReadingGrid,
  pairs: readonly LineConnectPair[],
  {
    maximumDepth = LINE_CONNECT_MAXIMUM_READING_DEPTH,
    usesUniqueness = false,
  }: LineConnectHumanSolveOptions = {},
): LineConnectHumanSolveTrace {
  const state = new LineConnectReadingState(grid);
  state.load(pairs);
  const basicReading = {
    ...lineConnectBasicReading,
    checksInterchangeable: usesUniqueness,
  };
  if (state.advance(basicReading) !== LINE_CONNECT_NO_CONFLICT) {
    return { status: "contradiction" };
  }
  const entryRatio = 1 - state.undecidedEdgeCount / grid.edgeCount;
  const stalls: LineConnectStall[] = [];
  while (state.undecidedEdgeCount > 0) {
    const openCellCount = state.countOpenCells();
    const reading = findNextReading(state, maximumDepth, usesUniqueness);
    if (reading === null) {
      return { status: "stuck", stalls };
    }
    const { kind, scan } = reading;
    stalls.push({
      kind,
      depth: scan.depth,
      candidateCount: scan.refutations.length,
      openCellCount,
    });
    state.clearTouched();
    const isConsistent = scan.refutations.every(({ edge, passes }) =>
      state.decide(edge, !passes),
    );
    if (
      !isConsistent ||
      state.advance(basicReading) !== LINE_CONNECT_NO_CONFLICT
    ) {
      return { status: "contradiction" };
    }
  }
  return {
    status: "solved",
    lines: traceDecidedLines(grid, pairs, state.edgeStates),
    stalls,
    entryRatio,
  };
}
