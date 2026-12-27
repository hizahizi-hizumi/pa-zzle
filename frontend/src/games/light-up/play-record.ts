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
import { parseDifficultyLevel } from "@/games/difficulty";
import type { LightUpDifficulty } from "@/games/light-up/difficulty";
import {
  createLightUpResult,
  type LightUpResult,
} from "@/games/light-up/play/use-light-up-play";
import {
  isCurrentLightUpProblemIdentity,
  isLightUpRecordedProblemIdentity,
  isLightUpSolveWorkload,
  type LightUpProblemIdentity,
  type LightUpRecordedProblemIdentity,
  type LightUpSolveWorkload,
} from "@/games/light-up/problem/problem";
import {
  calculateLightUpPlayScore,
  calculateLightUpTimeDeltaMs,
} from "@/games/light-up/score";
import type { LightUpSessionResult } from "@/games/light-up/session/session";

const LIGHT_UP_GAME_ID = "light-up";
const LIGHT_UP_PLAY_RECORD_PAYLOAD_VERSION = 1;

type LightUpPlayRecordPayload = {
  difficulty: LightUpDifficulty;
  problemIdentity: LightUpRecordedProblemIdentity;
  workload: LightUpSolveWorkload;
  performance: LightUpSessionResult;
};

export type LightUpPlayRecord = PlayRecord & {
  gameId: typeof LIGHT_UP_GAME_ID;
  payloadVersion: typeof LIGHT_UP_PLAY_RECORD_PAYLOAD_VERSION;
  payload: LightUpPlayRecordPayload;
};

type CreateLightUpPlayRecordInput = {
  difficulty: LightUpDifficulty;
  problemIdentity: LightUpProblemIdentity;
  workload: LightUpSolveWorkload;
  startedAt: number;
  completedAt: number;
  result: LightUpSessionResult;
};

function isLightUpPerformance(value: unknown): value is LightUpSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.removedBulbCount) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.inputCount) &&
    // 外したカメラは置くときに、待ったは戻す操作が履歴に残るときに、それぞれ1回以上押しているので、押した回数を超えない。
    value.removedBulbCount <= value.inputCount &&
    value.undoCount <= value.inputCount
  );
}

export function isLightUpPlayRecord(
  record: PlayRecord,
): record is LightUpPlayRecord {
  if (
    record.gameId !== LIGHT_UP_GAME_ID ||
    record.payloadVersion !== LIGHT_UP_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isLightUpRecordedProblemIdentity(problemIdentity) &&
    isLightUpSolveWorkload(workload) &&
    isLightUpPerformance(performance)
  );
}

export type LightUpRecordedResult = {
  difficulty: LightUpDifficulty;
  problemIdentity: LightUpProblemIdentity;
  result: LightUpResult;
};

export function restoreLightUpRecordedResult(
  record: PlayRecord,
): LightUpRecordedResult | null {
  if (
    !isLightUpPlayRecord(record) ||
    !isCurrentLightUpProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createLightUpResult(performance, workload),
  };
}

export function createLightUpPlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateLightUpPlayRecordInput): LightUpPlayRecord {
  return {
    id: createPlayRecordId([
      LIGHT_UP_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: LIGHT_UP_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: LIGHT_UP_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: {
        whiteCellCount: workload.whiteCellCount,
        basicRoundCount: workload.basicRoundCount,
        singleLookaheadStallCount: workload.singleLookaheadStallCount,
        chainStallCount: workload.chainStallCount,
      },
      performance: {
        elapsedMs: result.elapsedMs,
        removedBulbCount: result.removedBulbCount,
        restartCount: result.restartCount,
        undoCount: result.undoCount,
        inputCount: result.inputCount,
      },
    },
  };
}

export function getLightUpPlayRecordScore(record: PlayRecord): number | null {
  if (!isLightUpPlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateLightUpPlayScore({ ...performance, workload }).total;
}

export function getLightUpPlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isLightUpPlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateLightUpTimeDeltaMs({
    elapsedMs: performance.elapsedMs,
    workload,
  });
}

export type LightUpPlayRecordMetricId =
  | "play-score"
  | "time-delta-ms"
  | "removed-bulb-count";

export const lightUpPlayRecordDefinition = {
  gameId: LIGHT_UP_GAME_ID,
  isRecord: isLightUpPlayRecord,
  getComparisonKey(record) {
    return isLightUpPlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isLightUpPlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getLightUpPlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getLightUpPlayRecordTimeDelta,
    },
    {
      id: "removed-bulb-count",
      direction: "lower",
      getValue(record) {
        return isLightUpPlayRecord(record)
          ? record.payload.performance.removedBulbCount
          : null;
      },
    },
  ],
} satisfies PlayRecordDefinition<LightUpPlayRecordMetricId>;
