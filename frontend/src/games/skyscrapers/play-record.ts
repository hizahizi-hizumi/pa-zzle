import {
  createPlayRecordId,
  type PlayRecord,
} from "@pa-zzle/shared/records/play-record";
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  createPlayRecordDefinition,
  createPlayRecordValueReader,
} from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { SkyscrapersDifficulty } from "@/games/skyscrapers/difficulty";
import {
  createSkyscrapersResult,
  type SkyscrapersResult,
} from "@/games/skyscrapers/play/use-skyscrapers-play";
import {
  isCurrentSkyscrapersProblemIdentity,
  isSkyscrapersRecordedProblemIdentity,
  isSkyscrapersSolveWorkload,
  type SkyscrapersProblemIdentity,
  type SkyscrapersRecordedProblemIdentity,
  type SkyscrapersSolveWorkload,
} from "@/games/skyscrapers/problem/problem";
import {
  calculateSkyscrapersPlayScore,
  calculateSkyscrapersTimeDeltaMs,
} from "@/games/skyscrapers/score";
import type { SkyscrapersSessionResult } from "@/games/skyscrapers/session/session";

const SKYSCRAPERS_GAME_ID = "skyscrapers";
const SKYSCRAPERS_PLAY_RECORD_PAYLOAD_VERSION = 1;

type SkyscrapersPlayRecordPayload = {
  difficulty: SkyscrapersDifficulty;
  problemIdentity: SkyscrapersRecordedProblemIdentity;
  workload: SkyscrapersSolveWorkload;
  performance: SkyscrapersSessionResult;
};

export type SkyscrapersPlayRecord = PlayRecord & {
  gameId: typeof SKYSCRAPERS_GAME_ID;
  payloadVersion: typeof SKYSCRAPERS_PLAY_RECORD_PAYLOAD_VERSION;
  payload: SkyscrapersPlayRecordPayload;
};

type CreateSkyscrapersPlayRecordInput = {
  difficulty: SkyscrapersDifficulty;
  problemIdentity: SkyscrapersProblemIdentity;
  workload: SkyscrapersSolveWorkload;
  startedAt: number;
  completedAt: number;
  result: SkyscrapersSessionResult;
};

function isSkyscrapersPerformance(
  value: unknown,
): value is SkyscrapersSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.retractionCount) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.undoCount)
  );
}

export function isSkyscrapersPlayRecord(
  record: PlayRecord,
): record is SkyscrapersPlayRecord {
  if (
    record.gameId !== SKYSCRAPERS_GAME_ID ||
    record.payloadVersion !== SKYSCRAPERS_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isSkyscrapersRecordedProblemIdentity(problemIdentity) &&
    isSkyscrapersSolveWorkload(workload) &&
    isSkyscrapersPerformance(performance)
  );
}

export type SkyscrapersRecordedResult = {
  difficulty: SkyscrapersDifficulty;
  problemIdentity: SkyscrapersProblemIdentity;
  result: SkyscrapersResult;
};

export function restoreSkyscrapersRecordedResult(
  record: PlayRecord,
): SkyscrapersRecordedResult | null {
  if (
    !isSkyscrapersPlayRecord(record) ||
    !isCurrentSkyscrapersProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createSkyscrapersResult(performance, workload),
  };
}

export function createSkyscrapersPlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateSkyscrapersPlayRecordInput): SkyscrapersPlayRecord {
  return {
    id: createPlayRecordId([
      SKYSCRAPERS_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: SKYSCRAPERS_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: SKYSCRAPERS_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: {
        buildingCount: workload.buildingCount,
        lightStallCount: workload.lightStallCount,
        heavyStallCount: workload.heavyStallCount,
        crossCheckCount: workload.crossCheckCount,
      },
      performance: {
        elapsedMs: result.elapsedMs,
        retractionCount: result.retractionCount,
        restartCount: result.restartCount,
        undoCount: result.undoCount,
      },
    },
  };
}

const getSkyscrapersPlayRecordScore = createPlayRecordValueReader(
  isSkyscrapersPlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateSkyscrapersPlayScore({ ...performance, workload }).total,
);

const getSkyscrapersPlayRecordTimeDelta = createPlayRecordValueReader(
  isSkyscrapersPlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateSkyscrapersTimeDeltaMs({
      elapsedMs: performance.elapsedMs,
      workload,
    }),
);

export const skyscrapersPlayRecordDefinition = createPlayRecordDefinition({
  gameId: SKYSCRAPERS_GAME_ID,
  isRecord: isSkyscrapersPlayRecord,
  getScore: getSkyscrapersPlayRecordScore,
  getTimeDelta: getSkyscrapersPlayRecordTimeDelta,
  additionalMetrics: [
    {
      id: "retraction-count",
      direction: "lower",
      getValue: createPlayRecordValueReader(
        isSkyscrapersPlayRecord,
        ({ payload }) => payload.performance.retractionCount,
      ),
    },
  ],
});
