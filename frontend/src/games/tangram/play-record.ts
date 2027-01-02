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
import type { TangramDifficulty } from "@/games/tangram/difficulty";
import {
  createTangramResult,
  type TangramResult,
} from "@/games/tangram/play/use-tangram-play";
import {
  isCurrentTangramProblemIdentity,
  isTangramRecordedProblemIdentity,
  type TangramProblemIdentity,
  type TangramRecordedProblemIdentity,
} from "@/games/tangram/problem/problem";
import {
  isTangramWorkload,
  type TangramWorkload,
} from "@/games/tangram/problem/workload";
import {
  calculateTangramPlayScore,
  calculateTangramTimeDeltaMs,
} from "@/games/tangram/score";
import type { TangramSessionResult } from "@/games/tangram/session/session";

const TANGRAM_GAME_ID = "tangram";
const TANGRAM_PLAY_RECORD_PAYLOAD_VERSION = 1;

type TangramPlayRecordPayload = {
  difficulty: TangramDifficulty;
  problemIdentity: TangramRecordedProblemIdentity;
  workload: TangramWorkload;
  performance: TangramSessionResult;
};

type TangramPlayRecord = PlayRecord & {
  gameId: typeof TANGRAM_GAME_ID;
  payloadVersion: typeof TANGRAM_PLAY_RECORD_PAYLOAD_VERSION;
  payload: TangramPlayRecordPayload;
};

type CreateTangramPlayRecordInput = {
  difficulty: TangramDifficulty;
  problemIdentity: TangramProblemIdentity;
  startedAt: number;
  completedAt: number;
  result: TangramSessionResult & { workload: TangramWorkload };
};

function isTangramPerformance(value: unknown): value is TangramSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.placeCount) &&
    isNonNegativeInteger(value.returnCount) &&
    isNonNegativeInteger(value.restartCount) &&
    // 手元へ戻せるのは置いたピースだけなので、置いた回数を超えない。
    value.returnCount <= value.placeCount
  );
}

export function isTangramPlayRecord(
  record: PlayRecord,
): record is TangramPlayRecord {
  if (
    record.gameId !== TANGRAM_GAME_ID ||
    record.payloadVersion !== TANGRAM_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isTangramRecordedProblemIdentity(problemIdentity) &&
    isTangramWorkload(workload) &&
    isTangramPerformance(performance)
  );
}

function copyPerformance({
  elapsedMs,
  placeCount,
  returnCount,
  restartCount,
}: TangramSessionResult): TangramSessionResult {
  return { elapsedMs, placeCount, returnCount, restartCount };
}

export type TangramRecordedResult = {
  difficulty: TangramDifficulty;
  problemIdentity: TangramProblemIdentity;
  result: TangramResult;
};

export function restoreTangramRecordedResult(
  record: PlayRecord,
): TangramRecordedResult | null {
  if (
    !isTangramPlayRecord(record) ||
    !isCurrentTangramProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createTangramResult(copyPerformance(performance), { ...workload }),
  };
}

export function createTangramPlayRecord({
  difficulty,
  problemIdentity,
  startedAt,
  completedAt,
  result,
}: CreateTangramPlayRecordInput): TangramPlayRecord {
  return {
    id: createPlayRecordId([
      TANGRAM_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: TANGRAM_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: TANGRAM_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: { ...result.workload },
      performance: copyPerformance(result),
    },
  };
}

const getTangramPlayRecordScore = createPlayRecordValueReader(
  isTangramPlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateTangramPlayScore({
      elapsedMs: performance.elapsedMs,
      workload,
    }).total,
);

const getTangramPlayRecordTimeDelta = createPlayRecordValueReader(
  isTangramPlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateTangramTimeDeltaMs({
      elapsedMs: performance.elapsedMs,
      workload,
    }),
);

export const tangramPlayRecordDefinition = createPlayRecordDefinition({
  gameId: TANGRAM_GAME_ID,
  isRecord: isTangramPlayRecord,
  getScore: getTangramPlayRecordScore,
  getTimeDelta: getTangramPlayRecordTimeDelta,
});
