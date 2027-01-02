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
import type { PipePuzzleDifficulty } from "@/games/pipe-puzzle/difficulty";
import {
  createPipePuzzleResult,
  type PipePuzzleResult,
} from "@/games/pipe-puzzle/play/use-pipe-puzzle-play";
import {
  isCurrentPipePuzzleProblemIdentity,
  isPipePuzzleRecordedProblemIdentity,
  isPipePuzzleSolveWorkload,
  type PipePuzzleProblemIdentity,
  type PipePuzzleRecordedProblemIdentity,
  type PipePuzzleSolveWorkload,
} from "@/games/pipe-puzzle/problem/problem";
import {
  calculatePipePuzzlePlayScore,
  calculatePipePuzzleTimeDeltaMs,
} from "@/games/pipe-puzzle/score";
import type { PipePuzzleSessionResult } from "@/games/pipe-puzzle/session/session";

const PIPE_PUZZLE_GAME_ID = "pipe-puzzle";
const PIPE_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION = 1;

type PipePuzzlePlayRecordPayload = {
  difficulty: PipePuzzleDifficulty;
  problemIdentity: PipePuzzleRecordedProblemIdentity;
  workload: PipePuzzleSolveWorkload;
  performance: PipePuzzleSessionResult;
};

type PipePuzzlePlayRecord = PlayRecord & {
  gameId: typeof PIPE_PUZZLE_GAME_ID;
  payloadVersion: typeof PIPE_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION;
  payload: PipePuzzlePlayRecordPayload;
};

type CreatePipePuzzlePlayRecordInput = {
  difficulty: PipePuzzleDifficulty;
  problemIdentity: PipePuzzleProblemIdentity;
  startedAt: number;
  completedAt: number;
  result: PipePuzzleSessionResult & { workload: PipePuzzleSolveWorkload };
};

function isPipePuzzlePerformance(
  value: unknown,
): value is PipePuzzleSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.restartCount) &&
    isPositiveInteger(value.turnCount)
  );
}

export function isPipePuzzlePlayRecord(
  record: PlayRecord,
): record is PipePuzzlePlayRecord {
  if (
    record.gameId !== PIPE_PUZZLE_GAME_ID ||
    record.payloadVersion !== PIPE_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isPipePuzzleRecordedProblemIdentity(problemIdentity) &&
    isPipePuzzleSolveWorkload(workload) &&
    isPipePuzzlePerformance(performance) &&
    workload.requiredTurnCount <= performance.turnCount
  );
}

export type PipePuzzleRecordedResult = {
  difficulty: PipePuzzleDifficulty;
  problemIdentity: PipePuzzleProblemIdentity;
  result: PipePuzzleResult;
};

export function restorePipePuzzleRecordedResult(
  record: PlayRecord,
): PipePuzzleRecordedResult | null {
  if (
    !isPipePuzzlePlayRecord(record) ||
    !isCurrentPipePuzzleProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createPipePuzzleResult(performance, workload),
  };
}

export function createPipePuzzlePlayRecord({
  difficulty,
  problemIdentity,
  startedAt,
  completedAt,
  result,
}: CreatePipePuzzlePlayRecordInput): PipePuzzlePlayRecord {
  return {
    id: createPlayRecordId([
      PIPE_PUZZLE_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: PIPE_PUZZLE_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: PIPE_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: {
        requiredTurnCount: result.workload.requiredTurnCount,
        trialPipeCount: result.workload.trialPipeCount,
      },
      performance: {
        elapsedMs: result.elapsedMs,
        restartCount: result.restartCount,
        turnCount: result.turnCount,
      },
    },
  };
}

const getPipePuzzlePlayRecordScore = createPlayRecordValueReader(
  isPipePuzzlePlayRecord,
  ({ payload: { workload, performance } }) =>
    calculatePipePuzzlePlayScore({
      elapsedMs: performance.elapsedMs,
      workload,
    }).total,
);

const getPipePuzzlePlayRecordTimeDelta = createPlayRecordValueReader(
  isPipePuzzlePlayRecord,
  ({ payload: { workload, performance } }) =>
    calculatePipePuzzleTimeDeltaMs({
      elapsedMs: performance.elapsedMs,
      workload,
    }),
);

export const pipePuzzlePlayRecordDefinition = createPlayRecordDefinition({
  gameId: PIPE_PUZZLE_GAME_ID,
  isRecord: isPipePuzzlePlayRecord,
  getScore: getPipePuzzlePlayRecordScore,
  getTimeDelta: getPipePuzzlePlayRecordTimeDelta,
});
