import {
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import type { BridgesPooledProblem } from "@/games/bridges/problem/problem-pool";
import { getBridgesNetwork } from "@/games/bridges/puzzle/board";

export type BridgesSolveWorkload = {
  islandCount: number;
  edgeCount: number;
  bridgeCount: number;
  countRoundCount: number;
  connectivityRoundCount: number;
  countReasoningUndecidedEdgeCount: number;
  lookaheadRoundCount?: number;
  crossingBlockCount?: number;
};

export function measureBridgesSolveWorkload({
  problem,
  analysis,
}: BridgesPooledProblem): BridgesSolveWorkload {
  const clueTotal = problem.islands.reduce(
    (total, { clue }) => total + clue,
    0,
  );
  return {
    islandCount: problem.islands.length,
    edgeCount: getBridgesNetwork(problem).edges.length,
    bridgeCount: clueTotal / 2,
    countRoundCount: analysis.countRoundCount,
    connectivityRoundCount: analysis.connectivityRoundCount,
    countReasoningUndecidedEdgeCount: analysis.countReasoningUndecidedEdgeCount,
    lookaheadRoundCount: analysis.lookaheadRoundCount,
    crossingBlockCount: analysis.crossingBlockCount,
  };
}

export function isBridgesSolveWorkload(
  value: unknown,
): value is BridgesSolveWorkload {
  if (!isRecordObject(value)) {
    return false;
  }
  const {
    islandCount,
    edgeCount,
    bridgeCount,
    countRoundCount,
    connectivityRoundCount,
    countReasoningUndecidedEdgeCount,
    lookaheadRoundCount,
    crossingBlockCount,
  } = value;
  return (
    isPositiveInteger(islandCount) &&
    isNonNegativeInteger(edgeCount) &&
    isNonNegativeInteger(bridgeCount) &&
    isNonNegativeInteger(countRoundCount) &&
    isNonNegativeInteger(connectivityRoundCount) &&
    isNonNegativeInteger(countReasoningUndecidedEdgeCount) &&
    // 連結グラフには島の数より1少ない数以上の辺が必要になる。
    edgeCount >= islandCount - 1 &&
    bridgeCount >= islandCount - 1 &&
    countReasoningUndecidedEdgeCount <= edgeCount &&
    (lookaheadRoundCount === undefined ||
      (isNonNegativeInteger(lookaheadRoundCount) &&
        lookaheadRoundCount <= connectivityRoundCount)) &&
    (crossingBlockCount === undefined ||
      (isNonNegativeInteger(crossingBlockCount) &&
        crossingBlockCount <= edgeCount))
  );
}
