import {
  createPlayRecordId,
  type PlayRecord,
} from "@pa-zzle/shared/records/play-record";
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import type { PlayRecordDefinition } from "@/features/records/play-record-definition";
import type { BridgesDifficulty } from "@/games/bridges/difficulty";
import {
  type BridgesResult,
  createBridgesResult,
} from "@/games/bridges/play/use-bridges-play";
import {
  type BridgesProblemIdentity,
  type BridgesRecordedProblemIdentity,
  isBridgesRecordedProblemIdentity,
  isCurrentBridgesProblemIdentity,
} from "@/games/bridges/problem/problem";
import {
  type BridgesSolveWorkload,
  isBridgesSolveWorkload,
} from "@/games/bridges/problem/workload";
import {
  calculateBridgesPlayScore,
  calculateBridgesTimeDeltaMs,
} from "@/games/bridges/score";
import type { BridgesSessionResult } from "@/games/bridges/session/session";
import { parseDifficultyLevel } from "@/games/difficulty";

const BRIDGES_GAME_ID = "bridges";
const BRIDGES_PLAY_RECORD_PAYLOAD_VERSION = 1;

type BridgesPlayRecordPayload = {
  difficulty: BridgesDifficulty;
  problemIdentity: BridgesRecordedProblemIdentity;
  workload: BridgesSolveWorkload;
  performance: BridgesSessionResult;
};

export type BridgesPlayRecord = PlayRecord & {
  gameId: typeof BRIDGES_GAME_ID;
  payloadVersion: typeof BRIDGES_PLAY_RECORD_PAYLOAD_VERSION;
  payload: BridgesPlayRecordPayload;
};

type CreateBridgesPlayRecordInput = {
  difficulty: BridgesDifficulty;
  problemIdentity: BridgesProblemIdentity;
  workload: BridgesSolveWorkload;
  startedAt: number;
  completedAt: number;
  result: BridgesSessionResult;
};

function isBridgesPerformance(value: unknown): value is BridgesSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.inputCount) &&
    isNonNegativeInteger(value.blockedCount) &&
    value.undoCount <= value.inputCount
  );
}

function isWorkloadOfRecordedIdentity(
  workload: BridgesSolveWorkload,
  identity: BridgesRecordedProblemIdentity,
): boolean {
  if (!isCurrentBridgesProblemIdentity(identity)) {
    return true;
  }
  const { size } = identity.conditions;
  return workload.islandCount <= size * size;
}

export function isBridgesPlayRecord(
  record: PlayRecord,
): record is BridgesPlayRecord {
  if (
    record.gameId !== BRIDGES_GAME_ID ||
    record.payloadVersion !== BRIDGES_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isBridgesRecordedProblemIdentity(problemIdentity) &&
    isBridgesSolveWorkload(workload) &&
    isWorkloadOfRecordedIdentity(workload, problemIdentity) &&
    isBridgesPerformance(performance)
  );
}

function copyPerformance({
  elapsedMs,
  undoCount,
  restartCount,
  inputCount,
  blockedCount,
}: BridgesSessionResult): BridgesSessionResult {
  return { elapsedMs, undoCount, restartCount, inputCount, blockedCount };
}

function copyWorkload({
  islandCount,
  edgeCount,
  bridgeCount,
  countRoundCount,
  connectivityRoundCount,
  countReasoningUndecidedEdgeCount,
  lookaheadRoundCount,
  crossingBlockCount,
}: BridgesSolveWorkload): BridgesSolveWorkload {
  return {
    islandCount,
    edgeCount,
    bridgeCount,
    countRoundCount,
    connectivityRoundCount,
    countReasoningUndecidedEdgeCount,
    ...(lookaheadRoundCount === undefined ? {} : { lookaheadRoundCount }),
    ...(crossingBlockCount === undefined ? {} : { crossingBlockCount }),
  };
}

export type BridgesRecordedResult = {
  difficulty: BridgesDifficulty;
  problemIdentity: BridgesProblemIdentity;
  result: BridgesResult;
};

export function restoreBridgesRecordedResult(
  record: PlayRecord,
): BridgesRecordedResult | null {
  if (
    !isBridgesPlayRecord(record) ||
    !isCurrentBridgesProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createBridgesResult(
      copyPerformance(performance),
      copyWorkload(workload),
    ),
  };
}

export function createBridgesPlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateBridgesPlayRecordInput): BridgesPlayRecord {
  return {
    id: createPlayRecordId([
      BRIDGES_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: BRIDGES_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: BRIDGES_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: copyWorkload(workload),
      performance: copyPerformance(result),
    },
  };
}

export function getBridgesPlayRecordScore(record: PlayRecord): number | null {
  if (!isBridgesPlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateBridgesPlayScore({
    elapsedMs: performance.elapsedMs,
    workload,
  }).total;
}

export function getBridgesPlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isBridgesPlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateBridgesTimeDeltaMs({
    elapsedMs: performance.elapsedMs,
    workload,
  });
}

export type BridgesPlayRecordMetricId = "play-score" | "time-delta-ms";

export const bridgesPlayRecordDefinition = {
  gameId: BRIDGES_GAME_ID,
  isRecord: isBridgesPlayRecord,
  getComparisonKey(record) {
    return isBridgesPlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isBridgesPlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getBridgesPlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getBridgesPlayRecordTimeDelta,
    },
  ],
} satisfies PlayRecordDefinition<BridgesPlayRecordMetricId>;
