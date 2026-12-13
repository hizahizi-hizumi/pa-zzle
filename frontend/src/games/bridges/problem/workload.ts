import type { BridgesPooledProblem } from "@/games/bridges/problem/problem-pool";
import { getBridgesNetwork } from "@/games/bridges/puzzle/board";
import {
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@/lib/type-guards";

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

/**
 * 記録など外部から読み戻した値が、作業の量として読めるかを確かめる。
 * 全島が1つにつながるので、行き先と橋の本数は島の数 − 1 以上。決まらない行き先は行き先の数を超えない。
 * 1手の先読みの回数は、つながりの読みの手詰まりの回数を超えない。交差で消えた行き先は行き先の数を超えない。
 */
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
