import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import { createPlayRecordId } from "@pa-zzle/shared/records/play-record";
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import type { PlayRecordDefinition } from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import {
  SHUTTLE_PARKING_DIFFICULTY_MODEL_VERSION,
  type ShuttleParkingDifficulty,
} from "@/games/shuttle-parking/difficulty";
import {
  createShuttleParkingResult,
  type ShuttleParkingResult,
} from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import {
  isCurrentShuttleParkingProblemIdentity,
  isShuttleParkingRecordedProblemIdentity,
  type ShuttleParkingProblemIdentity,
  type ShuttleParkingRecordedProblemIdentity,
} from "@/games/shuttle-parking/problem/problem";
import {
  calculateShuttleParkingPlayScore,
  calculateShuttleParkingTimeDeltaMs,
  SHUTTLE_PARKING_SCORE_MODEL_VERSION,
  type ShuttleParkingSpeedReference,
} from "@/games/shuttle-parking/score";
import type { ShuttleParkingSessionResult } from "@/games/shuttle-parking/session/session";

const SHUTTLE_PARKING_PLAY_RECORD_PAYLOAD_VERSION = 1;
const SHUTTLE_PARKING_GAME_ID = "shuttle-parking";

type ShuttleParkingProblemFacts = ShuttleParkingSpeedReference;

type ShuttleParkingPlayRecordPayload = {
  difficulty: ShuttleParkingDifficulty;
  scoreModelVersion: typeof SHUTTLE_PARKING_SCORE_MODEL_VERSION;
  difficultyModelVersion: string;
  problemIdentity: ShuttleParkingRecordedProblemIdentity;
  problemFacts: ShuttleParkingProblemFacts;
  performance: ShuttleParkingSessionResult;
};

export type ShuttleParkingPlayRecord = PlayRecord & {
  gameId: typeof SHUTTLE_PARKING_GAME_ID;
  payloadVersion: typeof SHUTTLE_PARKING_PLAY_RECORD_PAYLOAD_VERSION;
  payload: ShuttleParkingPlayRecordPayload;
};

type CreateShuttleParkingPlayRecordInput = {
  difficulty: ShuttleParkingDifficulty;
  problemIdentity: ShuttleParkingProblemIdentity;
  speedReference: ShuttleParkingSpeedReference;
  startedAt: number;
  completedAt: number;
  result: ShuttleParkingSessionResult;
};

function isShuttleParkingPerformance(
  value: unknown,
  carCount: number,
): value is ShuttleParkingSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.exitCount) &&
    isNonNegativeInteger(value.blockedExitCount) &&
    isNonNegativeInteger(value.stuckCount) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.restartCount) &&
    // 待ったや盤面を戻す操作で戻した車も再び出すため、出庫数は車の数以上になる。
    value.exitCount >= carCount &&
    value.stuckCount <= value.exitCount
  );
}

function isShuttleParkingProblemFacts(
  value: unknown,
): value is ShuttleParkingProblemFacts {
  return (
    isRecordObject(value) &&
    isPositiveInteger(value.carCount) &&
    isPositiveInteger(value.passengerCount)
  );
}

export function isShuttleParkingPlayRecord(
  record: PlayRecord,
): record is ShuttleParkingPlayRecord {
  if (
    record.gameId !== SHUTTLE_PARKING_GAME_ID ||
    record.payloadVersion !== SHUTTLE_PARKING_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const {
    difficulty,
    scoreModelVersion,
    difficultyModelVersion,
    problemIdentity,
    problemFacts,
    performance,
  } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    scoreModelVersion === SHUTTLE_PARKING_SCORE_MODEL_VERSION &&
    typeof difficultyModelVersion === "string" &&
    isShuttleParkingRecordedProblemIdentity(problemIdentity) &&
    isShuttleParkingProblemFacts(problemFacts) &&
    isShuttleParkingPerformance(performance, problemFacts.carCount)
  );
}

export function createShuttleParkingPlayRecord({
  difficulty,
  problemIdentity,
  speedReference,
  startedAt,
  completedAt,
  result,
}: CreateShuttleParkingPlayRecordInput): ShuttleParkingPlayRecord {
  return {
    id: createPlayRecordId([
      SHUTTLE_PARKING_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: SHUTTLE_PARKING_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: SHUTTLE_PARKING_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      scoreModelVersion: SHUTTLE_PARKING_SCORE_MODEL_VERSION,
      difficultyModelVersion: SHUTTLE_PARKING_DIFFICULTY_MODEL_VERSION,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      problemFacts: {
        carCount: speedReference.carCount,
        passengerCount: speedReference.passengerCount,
      },
      performance: {
        elapsedMs: result.elapsedMs,
        exitCount: result.exitCount,
        blockedExitCount: result.blockedExitCount,
        stuckCount: result.stuckCount,
        undoCount: result.undoCount,
        restartCount: result.restartCount,
      },
    },
  };
}

export type ShuttleParkingRecordedResult = {
  difficulty: ShuttleParkingDifficulty;
  problemIdentity: ShuttleParkingProblemIdentity;
  result: ShuttleParkingResult;
};

export function restoreShuttleParkingRecordedResult(
  record: PlayRecord,
): ShuttleParkingRecordedResult | null {
  if (
    !isShuttleParkingPlayRecord(record) ||
    !isCurrentShuttleParkingProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, problemFacts, performance } =
    record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createShuttleParkingResult(performance, problemFacts),
  };
}

export function getShuttleParkingPlayRecordScore(
  record: PlayRecord,
): number | null {
  if (!isShuttleParkingPlayRecord(record)) {
    return null;
  }

  const { performance, problemFacts } = record.payload;
  return calculateShuttleParkingPlayScore({
    speedReference: problemFacts,
    elapsedMs: performance.elapsedMs,
    stuckCount: performance.stuckCount,
  }).total;
}

export function getShuttleParkingPlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isShuttleParkingPlayRecord(record)) {
    return null;
  }

  return calculateShuttleParkingTimeDeltaMs({
    elapsedMs: record.payload.performance.elapsedMs,
    speedReference: record.payload.problemFacts,
  });
}

export type ShuttleParkingPlayRecordMetricId =
  | "play-score"
  | "time-delta-ms"
  | "stuck-count";

export const shuttleParkingPlayRecordDefinition = {
  gameId: SHUTTLE_PARKING_GAME_ID,
  isRecord: isShuttleParkingPlayRecord,
  getComparisonKey(record) {
    return isShuttleParkingPlayRecord(record)
      ? record.payload.difficulty
      : null;
  },
  // 戻した車を除いた手数は、必ず問題の車の数と同じになり、比べる値にならない。
  getClearPerformance(record) {
    if (!isShuttleParkingPlayRecord(record)) {
      return null;
    }
    const { elapsedMs, stuckCount } = record.payload.performance;
    return { elapsedMs, mistakeCount: stuckCount };
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getShuttleParkingPlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getShuttleParkingPlayRecordTimeDelta,
    },
    {
      id: "stuck-count",
      direction: "lower",
      getValue(record) {
        return isShuttleParkingPlayRecord(record)
          ? record.payload.performance.stuckCount
          : null;
      },
    },
  ],
} satisfies PlayRecordDefinition<ShuttleParkingPlayRecordMetricId>;
