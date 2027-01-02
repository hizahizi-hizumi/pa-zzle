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
import type { WadoKaichinDifficulty } from "@/games/wado-kaichin/difficulty";
import {
  createWadoKaichinResult,
  type WadoKaichinResult,
} from "@/games/wado-kaichin/play/use-wado-kaichin-play";
import {
  isCurrentWadoKaichinProblemIdentity,
  isWadoKaichinRecordedProblemIdentity,
  isWadoKaichinSolveWorkload,
  type WadoKaichinProblemIdentity,
  type WadoKaichinRecordedProblemIdentity,
  type WadoKaichinSolveWorkload,
} from "@/games/wado-kaichin/problem/problem";
import {
  calculateWadoKaichinPlayScore,
  calculateWadoKaichinTimeDeltaMs,
} from "@/games/wado-kaichin/score";
import type { WadoKaichinSessionResult } from "@/games/wado-kaichin/session/session";

const WADO_KAICHIN_GAME_ID = "wado-kaichin";
const WADO_KAICHIN_PLAY_RECORD_PAYLOAD_VERSION = 1;

type WadoKaichinPlayRecordPayload = {
  difficulty: WadoKaichinDifficulty;
  problemIdentity: WadoKaichinRecordedProblemIdentity;
  workload: WadoKaichinSolveWorkload;
  performance: WadoKaichinSessionResult;
};

export type WadoKaichinPlayRecord = PlayRecord & {
  gameId: typeof WADO_KAICHIN_GAME_ID;
  payloadVersion: typeof WADO_KAICHIN_PLAY_RECORD_PAYLOAD_VERSION;
  payload: WadoKaichinPlayRecordPayload;
};

type CreateWadoKaichinPlayRecordInput = {
  difficulty: WadoKaichinDifficulty;
  problemIdentity: WadoKaichinProblemIdentity;
  workload: WadoKaichinSolveWorkload;
  startedAt: number;
  completedAt: number;
  result: WadoKaichinSessionResult;
};

function isWadoKaichinPerformance(
  value: unknown,
): value is WadoKaichinSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.mismatchedKanjiCount)
  );
}

export function isWadoKaichinPlayRecord(
  record: PlayRecord,
): record is WadoKaichinPlayRecord {
  if (
    record.gameId !== WADO_KAICHIN_GAME_ID ||
    record.payloadVersion !== WADO_KAICHIN_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isWadoKaichinRecordedProblemIdentity(problemIdentity) &&
    isWadoKaichinSolveWorkload(workload) &&
    isWadoKaichinPerformance(performance)
  );
}

export type WadoKaichinRecordedResult = {
  difficulty: WadoKaichinDifficulty;
  problemIdentity: WadoKaichinProblemIdentity;
  result: WadoKaichinResult;
};

export function restoreWadoKaichinRecordedResult(
  record: PlayRecord,
): WadoKaichinRecordedResult | null {
  if (
    !isWadoKaichinPlayRecord(record) ||
    !isCurrentWadoKaichinProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createWadoKaichinResult(performance, workload),
  };
}

export function createWadoKaichinPlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateWadoKaichinPlayRecordInput): WadoKaichinPlayRecord {
  return {
    id: createPlayRecordId([
      WADO_KAICHIN_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: WADO_KAICHIN_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: WADO_KAICHIN_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: {
        earliestRank: workload.earliestRank,
        secondRank: workload.secondRank,
        fewestContinuationCount: workload.fewestContinuationCount,
      },
      performance: {
        elapsedMs: result.elapsedMs,
        mismatchedKanjiCount: result.mismatchedKanjiCount,
      },
    },
  };
}

export const getWadoKaichinPlayRecordScore = createPlayRecordValueReader(
  isWadoKaichinPlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateWadoKaichinPlayScore({ ...performance, workload }).total,
);

export const getWadoKaichinPlayRecordTimeDelta = createPlayRecordValueReader(
  isWadoKaichinPlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateWadoKaichinTimeDeltaMs({
      elapsedMs: performance.elapsedMs,
      workload,
    }),
);

export const wadoKaichinPlayRecordDefinition = createPlayRecordDefinition({
  gameId: WADO_KAICHIN_GAME_ID,
  isRecord: isWadoKaichinPlayRecord,
  getScore: getWadoKaichinPlayRecordScore,
  getTimeDelta: getWadoKaichinPlayRecordTimeDelta,
});
