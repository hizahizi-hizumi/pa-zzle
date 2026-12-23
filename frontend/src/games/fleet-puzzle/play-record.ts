import {
  createPlayRecordId,
  type PlayRecord,
} from "@/features/records/play-record";
import type { PlayRecordDefinition } from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import {
  createFleetPuzzleResult,
  type FleetPuzzleResult,
} from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import {
  type FleetPuzzleProblemIdentity,
  type FleetPuzzleRecordedProblemIdentity,
  type FleetPuzzleSolveWorkload,
  isCurrentFleetPuzzleProblemIdentity,
  isFleetPuzzleRecordedProblemIdentity,
  isFleetPuzzleSolveWorkload,
} from "@/games/fleet-puzzle/problem/problem";
import {
  calculateFleetPuzzlePlayScore,
  calculateFleetPuzzleSpeedScoreRule,
} from "@/games/fleet-puzzle/score";
import type { FleetPuzzleSessionResult } from "@/games/fleet-puzzle/session/session";
import { calculateTimeDeltaMs } from "@/games/score";
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@/lib/type-guards";

const FLEET_PUZZLE_GAME_ID = "fleet-puzzle";
const FLEET_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION = 1;

type FleetPuzzlePlayRecordPayload = {
  difficulty: FleetPuzzleDifficulty;
  problemIdentity: FleetPuzzleRecordedProblemIdentity;
  workload: FleetPuzzleSolveWorkload;
  performance: FleetPuzzleSessionResult;
};

export type FleetPuzzlePlayRecord = PlayRecord & {
  gameId: typeof FLEET_PUZZLE_GAME_ID;
  payloadVersion: typeof FLEET_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION;
  payload: FleetPuzzlePlayRecordPayload;
};

type CreateFleetPuzzlePlayRecordInput = {
  difficulty: FleetPuzzleDifficulty;
  problemIdentity: FleetPuzzleProblemIdentity;
  workload: FleetPuzzleSolveWorkload;
  startedAt: number;
  completedAt: number;
  result: FleetPuzzleSessionResult;
};

function isFleetPuzzlePerformance(
  value: unknown,
): value is FleetPuzzleSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.retractedShipCount) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.inputCount) &&
    // 船を置く操作1回で決まる船は1つまでで、待ったは履歴に残る操作を1回ずつ戻すので、どちらも操作の回数を超えない。
    value.retractedShipCount <= value.inputCount &&
    value.undoCount <= value.inputCount
  );
}

export function isFleetPuzzlePlayRecord(
  record: PlayRecord,
): record is FleetPuzzlePlayRecord {
  if (
    record.gameId !== FLEET_PUZZLE_GAME_ID ||
    record.payloadVersion !== FLEET_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isFleetPuzzleRecordedProblemIdentity(problemIdentity) &&
    isFleetPuzzleSolveWorkload(workload) &&
    isFleetPuzzlePerformance(performance)
  );
}

export type FleetPuzzleRecordedResult = {
  difficulty: FleetPuzzleDifficulty;
  problemIdentity: FleetPuzzleProblemIdentity;
  result: FleetPuzzleResult;
};

export function restoreFleetPuzzleRecordedResult(
  record: PlayRecord,
): FleetPuzzleRecordedResult | null {
  if (
    !isFleetPuzzlePlayRecord(record) ||
    !isCurrentFleetPuzzleProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createFleetPuzzleResult(performance, workload),
  };
}

export function createFleetPuzzlePlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateFleetPuzzlePlayRecordInput): FleetPuzzlePlayRecord {
  return {
    id: createPlayRecordId([
      FLEET_PUZZLE_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: FLEET_PUZZLE_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: FLEET_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload,
      performance: {
        elapsedMs: result.elapsedMs,
        retractedShipCount: result.retractedShipCount,
        restartCount: result.restartCount,
        undoCount: result.undoCount,
        inputCount: result.inputCount,
      },
    },
  };
}

export function getFleetPuzzlePlayRecordScore(
  record: PlayRecord,
): number | null {
  if (!isFleetPuzzlePlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateFleetPuzzlePlayScore({ ...performance, workload }).total;
}

export function getFleetPuzzlePlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isFleetPuzzlePlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateTimeDeltaMs(
    performance.elapsedMs,
    calculateFleetPuzzleSpeedScoreRule(workload),
  );
}

export type FleetPuzzlePlayRecordMetricId =
  | "play-score"
  | "time-delta-ms"
  | "retracted-ship-count";

export const fleetPuzzlePlayRecordDefinition = {
  gameId: FLEET_PUZZLE_GAME_ID,
  isRecord: isFleetPuzzlePlayRecord,
  getComparisonKey(record) {
    return isFleetPuzzlePlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isFleetPuzzlePlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getFleetPuzzlePlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getFleetPuzzlePlayRecordTimeDelta,
    },
    {
      id: "retracted-ship-count",
      direction: "lower",
      getValue(record) {
        return isFleetPuzzlePlayRecord(record)
          ? record.payload.performance.retractedShipCount
          : null;
      },
    },
  ],
} satisfies PlayRecordDefinition<FleetPuzzlePlayRecordMetricId>;
