import {
  createPlayRecordId,
  type PlayRecord,
} from "@/features/records/play-record";
import type { PlayRecordDefinition } from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { LineConnectDifficulty } from "@/games/line-connect/difficulty";
import {
  createLineConnectResult,
  type LineConnectResult,
} from "@/games/line-connect/play/use-line-connect-play";
import {
  isCurrentLineConnectProblemIdentity,
  isLineConnectRecordedProblemIdentity,
  isLineConnectSolveWorkload,
  type LineConnectProblemIdentity,
  type LineConnectRecordedProblemIdentity,
  type LineConnectSolveWorkload,
} from "@/games/line-connect/problem/problem";
import {
  calculateLineConnectPlayScore,
  calculateLineConnectSpeedScoreRule,
} from "@/games/line-connect/score";
import type { LineConnectSessionResult } from "@/games/line-connect/session/session";
import { calculateTimeDeltaMs } from "@/games/score";
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@/lib/type-guards";

const LINE_CONNECT_GAME_ID = "line-connect";
const LINE_CONNECT_PLAY_RECORD_PAYLOAD_VERSION = 1;

type LineConnectPlayRecordPayload = {
  difficulty: LineConnectDifficulty;
  problemIdentity: LineConnectRecordedProblemIdentity;
  workload: LineConnectSolveWorkload;
  performance: LineConnectSessionResult;
};

export type LineConnectPlayRecord = PlayRecord & {
  gameId: typeof LINE_CONNECT_GAME_ID;
  payloadVersion: typeof LINE_CONNECT_PLAY_RECORD_PAYLOAD_VERSION;
  payload: LineConnectPlayRecordPayload;
};

type CreateLineConnectPlayRecordInput = {
  difficulty: LineConnectDifficulty;
  problemIdentity: LineConnectProblemIdentity;
  workload: LineConnectSolveWorkload;
  startedAt: number;
  completedAt: number;
  result: LineConnectSessionResult;
};

function isLineConnectPerformance(
  value: unknown,
): value is LineConnectSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.rerouteCount) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.inputCount) &&
    // つなぎ直しも、待ったで戻す操作も、それぞれ線が変わった操作を1回以上伴う。
    value.rerouteCount <= value.inputCount &&
    value.undoCount <= value.inputCount
  );
}

export function isLineConnectPlayRecord(
  record: PlayRecord,
): record is LineConnectPlayRecord {
  if (
    record.gameId !== LINE_CONNECT_GAME_ID ||
    record.payloadVersion !== LINE_CONNECT_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isLineConnectRecordedProblemIdentity(problemIdentity) &&
    isLineConnectSolveWorkload(workload) &&
    isLineConnectPerformance(performance)
  );
}

export type LineConnectRecordedResult = {
  difficulty: LineConnectDifficulty;
  problemIdentity: LineConnectProblemIdentity;
  result: LineConnectResult;
};

export function restoreLineConnectRecordedResult(
  record: PlayRecord,
): LineConnectRecordedResult | null {
  if (
    !isLineConnectPlayRecord(record) ||
    !isCurrentLineConnectProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createLineConnectResult(performance, workload),
  };
}

export function createLineConnectPlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateLineConnectPlayRecordInput): LineConnectPlayRecord {
  return {
    id: createPlayRecordId([
      LINE_CONNECT_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: LINE_CONNECT_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: LINE_CONNECT_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: {
        cellCount: workload.cellCount,
        lineCount: workload.lineCount,
        readingCount: workload.readingCount,
        lookaheadCount: workload.lookaheadCount,
      },
      performance: {
        elapsedMs: result.elapsedMs,
        rerouteCount: result.rerouteCount,
        restartCount: result.restartCount,
        undoCount: result.undoCount,
        inputCount: result.inputCount,
      },
    },
  };
}

export function getLineConnectPlayRecordScore(
  record: PlayRecord,
): number | null {
  if (!isLineConnectPlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateLineConnectPlayScore({ ...performance, workload }).total;
}

export function getLineConnectPlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isLineConnectPlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateTimeDeltaMs(
    performance.elapsedMs,
    calculateLineConnectSpeedScoreRule(workload),
  );
}

export type LineConnectPlayRecordMetricId =
  | "play-score"
  | "time-delta-ms"
  | "reroute-count";

export const lineConnectPlayRecordDefinition = {
  gameId: LINE_CONNECT_GAME_ID,
  isRecord: isLineConnectPlayRecord,
  getComparisonKey(record) {
    return isLineConnectPlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isLineConnectPlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getLineConnectPlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getLineConnectPlayRecordTimeDelta,
    },
    {
      id: "reroute-count",
      direction: "lower",
      getValue(record) {
        return isLineConnectPlayRecord(record)
          ? record.payload.performance.rerouteCount
          : null;
      },
    },
  ],
} satisfies PlayRecordDefinition<LineConnectPlayRecordMetricId>;
