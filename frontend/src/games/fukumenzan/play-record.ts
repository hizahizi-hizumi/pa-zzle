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
import type { FukumenzanDifficulty } from "@/games/fukumenzan/difficulty";
import {
  createFukumenzanResult,
  type FukumenzanResult,
} from "@/games/fukumenzan/play/use-fukumenzan-play";
import {
  type FukumenzanProblemIdentity,
  type FukumenzanRecordedProblemIdentity,
  isCurrentFukumenzanProblemIdentity,
  isFukumenzanRecordedProblemIdentity,
  parseFukumenzanEquation,
} from "@/games/fukumenzan/problem/problem";
import { getFukumenzanPoolSplitCount } from "@/games/fukumenzan/problem/problem-pool";
import {
  type FukumenzanWorkload,
  isFukumenzanWorkload,
  measureFukumenzanWorkload,
} from "@/games/fukumenzan/problem/workload";
import {
  calculateFukumenzanPlayScore,
  calculateFukumenzanTimeDeltaMs,
} from "@/games/fukumenzan/score";
import type { FukumenzanSessionResult } from "@/games/fukumenzan/session/session";

const FUKUMENZAN_GAME_ID = "fukumenzan";
const FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION = 3;
const FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION_WITH_CROSSES = 2;
const FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION_WITHOUT_SPLITS = 1;

type FukumenzanCrossPerformance = Omit<
  FukumenzanSessionResult,
  "noteToggleCount"
> & { crossToggleCount: number };

type FukumenzanPlayRecordPayload<Workload, Performance> = {
  difficulty: FukumenzanDifficulty;
  problemIdentity: FukumenzanRecordedProblemIdentity;
  workload: Workload;
  performance: Performance;
};

type FukumenzanWorkloadWithoutSplits = Omit<FukumenzanWorkload, "splitCount">;

export type FukumenzanPlayRecord = PlayRecord & {
  gameId: typeof FUKUMENZAN_GAME_ID;
} & (
    | {
        payloadVersion: typeof FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION;
        payload: FukumenzanPlayRecordPayload<
          FukumenzanWorkload,
          FukumenzanSessionResult
        >;
      }
    | {
        payloadVersion: typeof FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION_WITH_CROSSES;
        payload: FukumenzanPlayRecordPayload<
          FukumenzanWorkload,
          FukumenzanCrossPerformance
        >;
      }
    | {
        payloadVersion: typeof FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION_WITHOUT_SPLITS;
        payload: FukumenzanPlayRecordPayload<
          FukumenzanWorkloadWithoutSplits,
          FukumenzanCrossPerformance
        >;
      }
  );

type CreateFukumenzanPlayRecordInput = {
  difficulty: FukumenzanDifficulty;
  problemIdentity: FukumenzanProblemIdentity;
  workload: FukumenzanWorkload;
  startedAt: number;
  completedAt: number;
  result: FukumenzanSessionResult;
};

function readRecordedPerformance(
  payloadVersion: number,
  value: unknown,
): FukumenzanSessionResult | null {
  if (!isRecordObject(value)) {
    return null;
  }
  const noteToggleCount =
    payloadVersion === FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION
      ? value.noteToggleCount
      : value.crossToggleCount;
  const { elapsedMs, undoCount, restartCount, placeCount, returnCount } = value;
  return isNonNegativeFiniteNumber(elapsedMs) &&
    isNonNegativeInteger(undoCount) &&
    isNonNegativeInteger(restartCount) &&
    isNonNegativeInteger(placeCount) &&
    isNonNegativeInteger(returnCount) &&
    isNonNegativeInteger(noteToggleCount) &&
    undoCount <= placeCount + returnCount + noteToggleCount
    ? {
        elapsedMs,
        undoCount,
        restartCount,
        placeCount,
        returnCount,
        noteToggleCount,
      }
    : null;
}

function readRecordedWorkload(
  payloadVersion: number,
  difficulty: FukumenzanDifficulty,
  problemIdentity: FukumenzanRecordedProblemIdentity,
  workload: unknown,
): FukumenzanWorkload | null {
  if (!isRecordObject(workload)) {
    return null;
  }
  const recorded =
    payloadVersion === FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION_WITHOUT_SPLITS
      ? { ...workload, splitCount: getFukumenzanPoolSplitCount(difficulty) }
      : workload;
  if (!isFukumenzanWorkload(recorded)) {
    return null;
  }
  if (!isCurrentFukumenzanProblemIdentity(problemIdentity)) {
    return recorded;
  }
  const measured = measureFukumenzanWorkload(
    parseFukumenzanEquation(problemIdentity.seed)!,
    recorded.splitCount,
  );
  return measured.letterCount === recorded.letterCount &&
    measured.letterCellCount === recorded.letterCellCount
    ? recorded
    : null;
}

export function isFukumenzanPlayRecord(
  record: PlayRecord,
): record is FukumenzanPlayRecord {
  if (
    record.gameId !== FUKUMENZAN_GAME_ID ||
    (record.payloadVersion !== FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION &&
      record.payloadVersion !==
        FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION_WITH_CROSSES &&
      record.payloadVersion !==
        FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION_WITHOUT_SPLITS) ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  const level =
    typeof difficulty === "string"
      ? parseDifficultyLevel(difficulty)
      : undefined;
  return (
    level !== undefined &&
    isFukumenzanRecordedProblemIdentity(problemIdentity) &&
    readRecordedWorkload(
      record.payloadVersion,
      level,
      problemIdentity,
      workload,
    ) !== null &&
    readRecordedPerformance(record.payloadVersion, performance) !== null
  );
}

function getRecordedWorkload({
  payloadVersion,
  payload,
}: FukumenzanPlayRecord): FukumenzanWorkload {
  return copyWorkload(
    readRecordedWorkload(
      payloadVersion,
      payload.difficulty,
      payload.problemIdentity,
      payload.workload,
    )!,
  );
}

function getRecordedPerformance({
  payloadVersion,
  payload,
}: FukumenzanPlayRecord): FukumenzanSessionResult {
  return readRecordedPerformance(payloadVersion, payload.performance)!;
}

function copyPerformance({
  elapsedMs,
  undoCount,
  restartCount,
  placeCount,
  returnCount,
  noteToggleCount,
}: FukumenzanSessionResult): FukumenzanSessionResult {
  return {
    elapsedMs,
    undoCount,
    restartCount,
    placeCount,
    returnCount,
    noteToggleCount,
  };
}

function copyWorkload({
  letterCount,
  letterCellCount,
  splitCount,
}: FukumenzanWorkload): FukumenzanWorkload {
  return { letterCount, letterCellCount, splitCount };
}

export type FukumenzanRecordedResult = {
  difficulty: FukumenzanDifficulty;
  problemIdentity: FukumenzanProblemIdentity;
  result: FukumenzanResult;
};

export function restoreFukumenzanRecordedResult(
  record: PlayRecord,
): FukumenzanRecordedResult | null {
  if (
    !isFukumenzanPlayRecord(record) ||
    record.payloadVersion !== FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION ||
    !isCurrentFukumenzanProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createFukumenzanResult(
      getRecordedPerformance(record),
      getRecordedWorkload(record),
    ),
  };
}

export function createFukumenzanPlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateFukumenzanPlayRecordInput): FukumenzanPlayRecord {
  return {
    id: createPlayRecordId([
      FUKUMENZAN_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: FUKUMENZAN_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: {
          addendLengths: [...problemIdentity.conditions.addendLengths],
        },
      },
      workload: copyWorkload(workload),
      performance: copyPerformance(result),
    },
  };
}

export function getFukumenzanPlayRecordScore(
  record: PlayRecord,
): number | null {
  if (!isFukumenzanPlayRecord(record)) {
    return null;
  }

  return calculateFukumenzanPlayScore({
    elapsedMs: record.payload.performance.elapsedMs,
    workload: getRecordedWorkload(record),
  }).total;
}

export function getFukumenzanPlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isFukumenzanPlayRecord(record)) {
    return null;
  }

  return calculateFukumenzanTimeDeltaMs({
    elapsedMs: record.payload.performance.elapsedMs,
    workload: getRecordedWorkload(record),
  });
}

export type FukumenzanPlayRecordMetricId = "play-score" | "time-delta-ms";

export const fukumenzanPlayRecordDefinition = {
  gameId: FUKUMENZAN_GAME_ID,
  isRecord: isFukumenzanPlayRecord,
  getComparisonKey(record) {
    return isFukumenzanPlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isFukumenzanPlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getFukumenzanPlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getFukumenzanPlayRecordTimeDelta,
    },
  ],
} satisfies PlayRecordDefinition<FukumenzanPlayRecordMetricId>;
