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
import type { PlayRecordDefinition } from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import {
  type IceFloorMazeDifficulty,
  isIceFloorMazeBoardShapeOfDifficulty,
} from "@/games/ice-floor-maze/difficulty";
import {
  createIceFloorMazeResult,
  type IceFloorMazeResult,
} from "@/games/ice-floor-maze/play/use-ice-floor-maze-play";
import {
  type IceFloorMazeProblemIdentity,
  type IceFloorMazeRecordedProblemIdentity,
  isCurrentIceFloorMazeProblemIdentity,
  isIceFloorMazeRecordedProblemIdentity,
} from "@/games/ice-floor-maze/problem/problem";
import {
  calculateIceFloorMazeMoveDelta,
  calculateIceFloorMazePlayScore,
  calculateIceFloorMazeTimeDeltaMs,
  getIceFloorMazeSpeedReference,
} from "@/games/ice-floor-maze/score";

const ICE_FLOOR_MAZE_GAME_ID = "ice-floor-maze";
const ICE_FLOOR_MAZE_PLAY_RECORD_PAYLOAD_VERSION = 1;

type IceFloorMazePlayPerformance = {
  elapsedMs: number;
  moveCount: number;
  undoCount: number;
  restartCount: number;
  optimalMoveCount: number;
};

type IceFloorMazePlayRecordPayload = {
  difficulty: IceFloorMazeDifficulty;
  problemIdentity: IceFloorMazeRecordedProblemIdentity;
  performance: IceFloorMazePlayPerformance;
};

type IceFloorMazePlayRecord = PlayRecord & {
  gameId: typeof ICE_FLOOR_MAZE_GAME_ID;
  payloadVersion: typeof ICE_FLOOR_MAZE_PLAY_RECORD_PAYLOAD_VERSION;
  payload: IceFloorMazePlayRecordPayload;
};

type CreateIceFloorMazePlayRecordInput = {
  difficulty: IceFloorMazeDifficulty;
  problemIdentity: IceFloorMazeProblemIdentity;
  startedAt: number;
  completedAt: number;
  result: IceFloorMazePlayPerformance;
};

function isIceFloorMazePerformance(
  value: unknown,
): value is IceFloorMazePlayPerformance {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isPositiveInteger(value.moveCount) &&
    isNonNegativeInteger(value.undoCount) &&
    value.undoCount <= value.moveCount &&
    isNonNegativeInteger(value.restartCount) &&
    isPositiveInteger(value.optimalMoveCount) &&
    value.optimalMoveCount <= value.moveCount
  );
}

function isRecordedIdentityOfDifficulty(
  identity: IceFloorMazeRecordedProblemIdentity,
  difficulty: IceFloorMazeDifficulty,
): boolean {
  return (
    !isCurrentIceFloorMazeProblemIdentity(identity) ||
    isIceFloorMazeBoardShapeOfDifficulty(identity.conditions, difficulty)
  );
}

export function isIceFloorMazePlayRecord(
  record: PlayRecord,
): record is IceFloorMazePlayRecord {
  if (
    record.gameId !== ICE_FLOOR_MAZE_GAME_ID ||
    record.payloadVersion !== ICE_FLOOR_MAZE_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, performance } = record.payload;
  const parsedDifficulty =
    typeof difficulty === "string"
      ? parseDifficultyLevel(difficulty)
      : undefined;
  return (
    parsedDifficulty !== undefined &&
    isIceFloorMazeRecordedProblemIdentity(problemIdentity) &&
    isRecordedIdentityOfDifficulty(problemIdentity, parsedDifficulty) &&
    isIceFloorMazePerformance(performance)
  );
}

export function createIceFloorMazePlayRecord({
  difficulty,
  problemIdentity,
  startedAt,
  completedAt,
  result,
}: CreateIceFloorMazePlayRecordInput): IceFloorMazePlayRecord {
  return {
    id: createPlayRecordId([
      ICE_FLOOR_MAZE_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: ICE_FLOOR_MAZE_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: ICE_FLOOR_MAZE_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      performance: {
        elapsedMs: result.elapsedMs,
        moveCount: result.moveCount,
        undoCount: result.undoCount,
        restartCount: result.restartCount,
        optimalMoveCount: result.optimalMoveCount,
      },
    },
  };
}

export type IceFloorMazeRecordedResult = {
  difficulty: IceFloorMazeDifficulty;
  problemIdentity: IceFloorMazeProblemIdentity;
  result: IceFloorMazeResult;
};

export function restoreIceFloorMazeRecordedResult(
  record: PlayRecord,
): IceFloorMazeRecordedResult | null {
  if (
    !isIceFloorMazePlayRecord(record) ||
    !isCurrentIceFloorMazeProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, performance } = record.payload;
  const { optimalMoveCount, ...sessionResult } = performance;
  return {
    difficulty,
    problemIdentity,
    result: createIceFloorMazeResult(
      sessionResult,
      problemIdentity,
      optimalMoveCount,
    ),
  };
}

function getIceFloorMazePlayRecordScore(record: PlayRecord): number | null {
  if (!isIceFloorMazePlayRecord(record)) {
    return null;
  }

  const { elapsedMs, moveCount, optimalMoveCount } = record.payload.performance;
  return calculateIceFloorMazePlayScore({
    elapsedMs,
    moveCount,
    speedReference: getIceFloorMazeSpeedReference(
      record.payload.problemIdentity,
    ),
    optimalMoveCount,
  }).total;
}

function getIceFloorMazePlayRecordTimeDelta(record: PlayRecord): number | null {
  if (!isIceFloorMazePlayRecord(record)) {
    return null;
  }

  const { elapsedMs, optimalMoveCount } = record.payload.performance;
  return calculateIceFloorMazeTimeDeltaMs({
    elapsedMs,
    speedReference: getIceFloorMazeSpeedReference(
      record.payload.problemIdentity,
    ),
    optimalMoveCount,
  });
}

function getIceFloorMazePlayRecordMoveDelta(record: PlayRecord): number | null {
  if (!isIceFloorMazePlayRecord(record)) {
    return null;
  }

  const { moveCount, optimalMoveCount } = record.payload.performance;
  return calculateIceFloorMazeMoveDelta({ moveCount, optimalMoveCount });
}

export type IceFloorMazePlayRecordMetricId =
  | "play-score"
  | "time-delta-ms"
  | "move-delta";

export const iceFloorMazePlayRecordDefinition = {
  gameId: ICE_FLOOR_MAZE_GAME_ID,
  isRecord: isIceFloorMazePlayRecord,
  getComparisonKey(record) {
    return isIceFloorMazePlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    if (!isIceFloorMazePlayRecord(record)) {
      return null;
    }
    const { elapsedMs, moveCount, optimalMoveCount } =
      record.payload.performance;
    return {
      elapsedMs,
      moves: { completionMoveCount: moveCount, optimalMoveCount },
    };
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getIceFloorMazePlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getIceFloorMazePlayRecordTimeDelta,
    },
    {
      id: "move-delta",
      direction: "lower",
      getValue: getIceFloorMazePlayRecordMoveDelta,
    },
  ],
} satisfies PlayRecordDefinition<IceFloorMazePlayRecordMetricId>;

export const _private = {
  getIceFloorMazePlayRecordScore,
  getIceFloorMazePlayRecordTimeDelta,
  getIceFloorMazePlayRecordMoveDelta,
};
