import {
  createPlayRecordId,
  type PlayRecord,
} from "@pa-zzle/shared/records/play-record";
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  createPlayRecordDefinition,
  createPlayRecordValueReader,
} from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { LightsOffDifficulty } from "@/games/lights-off/difficulty";
import {
  createLightsOffResult,
  type LightsOffResult,
} from "@/games/lights-off/play/use-lights-off-play";
import {
  isCurrentLightsOffProblemIdentity,
  isLightsOffRecordedProblemIdentity,
  type LightsOffProblemIdentity,
  type LightsOffRecordedProblemIdentity,
} from "@/games/lights-off/problem/problem";
import {
  calculateLightsOffPlayScore,
  calculateLightsOffTimeDeltaMs,
  type LightsOffScoredWorkload,
} from "@/games/lights-off/score";
import type { LightsOffSessionResult } from "@/games/lights-off/session/session";

const LIGHTS_OFF_GAME_ID = "lights-off";
const LIGHTS_OFF_PLAY_RECORD_PAYLOAD_VERSION = 1;

type LightsOffPlayRecordPayload = {
  difficulty: LightsOffDifficulty;
  problemIdentity: LightsOffRecordedProblemIdentity;
  workload: LightsOffScoredWorkload;
  performance: LightsOffSessionResult;
};

type LightsOffPlayRecord = PlayRecord & {
  gameId: typeof LIGHTS_OFF_GAME_ID;
  payloadVersion: typeof LIGHTS_OFF_PLAY_RECORD_PAYLOAD_VERSION;
  payload: LightsOffPlayRecordPayload;
};

type CreateLightsOffPlayRecordInput = {
  difficulty: LightsOffDifficulty;
  problemIdentity: LightsOffProblemIdentity;
  startedAt: number;
  completedAt: number;
  result: LightsOffSessionResult & { workload: LightsOffScoredWorkload };
};

function isLightsOffScoredWorkload(
  value: unknown,
): value is LightsOffScoredWorkload {
  return (
    isRecordObject(value) &&
    isPositiveInteger(value.minimumPressCount) &&
    isPositiveInteger(value.imaginedPressCount)
  );
}

function isLightsOffPerformance(
  value: unknown,
): value is LightsOffSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isPositiveInteger(value.pressCount) &&
    isPositiveInteger(value.markedCellCount) &&
    isNonNegativeInteger(value.removedMarkCount) &&
    isNonNegativeInteger(value.restartCount) &&
    // 残った印も消した印も、付けるときに1回ずつ押している。
    value.markedCellCount + value.removedMarkCount <= value.pressCount
  );
}

export function isLightsOffPlayRecord(
  record: PlayRecord,
): record is LightsOffPlayRecord {
  if (
    record.gameId !== LIGHTS_OFF_GAME_ID ||
    record.payloadVersion !== LIGHTS_OFF_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isLightsOffRecordedProblemIdentity(problemIdentity) &&
    isLightsOffScoredWorkload(workload) &&
    isLightsOffPerformance(performance) &&
    workload.minimumPressCount <= performance.markedCellCount
  );
}

export function createLightsOffPlayRecord({
  difficulty,
  problemIdentity,
  startedAt,
  completedAt,
  result,
}: CreateLightsOffPlayRecordInput): LightsOffPlayRecord {
  return {
    id: createPlayRecordId([
      LIGHTS_OFF_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: LIGHTS_OFF_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: LIGHTS_OFF_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: { ...result.workload },
      performance: {
        elapsedMs: result.elapsedMs,
        pressCount: result.pressCount,
        markedCellCount: result.markedCellCount,
        removedMarkCount: result.removedMarkCount,
        restartCount: result.restartCount,
      },
    },
  };
}

export type LightsOffRecordedResult = {
  difficulty: LightsOffDifficulty;
  problemIdentity: LightsOffProblemIdentity;
  result: LightsOffResult;
};

export function restoreLightsOffRecordedResult(
  record: PlayRecord,
): LightsOffRecordedResult | null {
  if (
    !isLightsOffPlayRecord(record) ||
    !isCurrentLightsOffProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createLightsOffResult(performance, workload),
  };
}

const getLightsOffPlayRecordScore = createPlayRecordValueReader(
  isLightsOffPlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateLightsOffPlayScore({ ...performance, workload }).total,
);

const getLightsOffPlayRecordTimeDelta = createPlayRecordValueReader(
  isLightsOffPlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateLightsOffTimeDeltaMs({
      elapsedMs: performance.elapsedMs,
      workload,
    }),
);

export const lightsOffPlayRecordDefinition = createPlayRecordDefinition({
  gameId: LIGHTS_OFF_GAME_ID,
  isRecord: isLightsOffPlayRecord,
  getScore: getLightsOffPlayRecordScore,
  getTimeDelta: getLightsOffPlayRecordTimeDelta,
  additionalMetrics: [
    {
      id: "removed-mark-count",
      direction: "lower",
      getValue: createPlayRecordValueReader(
        isLightsOffPlayRecord,
        ({ payload }) => payload.performance.removedMarkCount,
      ),
    },
  ],
});

export const _private = {
  getLightsOffPlayRecordScore,
  getLightsOffPlayRecordTimeDelta,
};
