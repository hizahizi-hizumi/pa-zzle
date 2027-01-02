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
import type { PegSolitaireDifficulty } from "@/games/peg-solitaire/difficulty";
import {
  createPegSolitaireResult,
  type PegSolitaireResult,
} from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import {
  isCurrentPegSolitaireProblemIdentity,
  isPegSolitaireRecordedProblemIdentity,
  type PegSolitaireProblemIdentity,
  type PegSolitaireRecordedProblemIdentity,
} from "@/games/peg-solitaire/problem/problem";
import {
  isPegSolitaireWorkload,
  type PegSolitaireWorkload,
} from "@/games/peg-solitaire/problem/workload";
import {
  calculatePegSolitairePlayScore,
  calculatePegSolitaireTimeDeltaMs,
} from "@/games/peg-solitaire/score";
import type { PegSolitaireSessionResult } from "@/games/peg-solitaire/session/session";

const PEG_SOLITAIRE_GAME_ID = "peg-solitaire";
const PEG_SOLITAIRE_PLAY_RECORD_PAYLOAD_VERSION = 1;

type PegSolitairePlayRecordPayload = {
  difficulty: PegSolitaireDifficulty;
  problemIdentity: PegSolitaireRecordedProblemIdentity;
  workload: PegSolitaireWorkload;
  performance: PegSolitaireSessionResult;
};

type PegSolitairePlayRecord = PlayRecord & {
  gameId: typeof PEG_SOLITAIRE_GAME_ID;
  payloadVersion: typeof PEG_SOLITAIRE_PLAY_RECORD_PAYLOAD_VERSION;
  payload: PegSolitairePlayRecordPayload;
};

type CreatePegSolitairePlayRecordInput = {
  difficulty: PegSolitaireDifficulty;
  problemIdentity: PegSolitaireProblemIdentity;
  startedAt: number;
  completedAt: number;
  result: PegSolitaireSessionResult & { workload: PegSolitaireWorkload };
};

function isPegSolitairePerformance(
  value: unknown,
): value is PegSolitaireSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.retractedJumpCount) &&
    // どちらの操作も、1回で少なくとも1手を取り消す。
    value.retractedJumpCount >= value.undoCount + value.restartCount
  );
}

export function isPegSolitairePlayRecord(
  record: PlayRecord,
): record is PegSolitairePlayRecord {
  if (
    record.gameId !== PEG_SOLITAIRE_GAME_ID ||
    record.payloadVersion !== PEG_SOLITAIRE_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isPegSolitaireRecordedProblemIdentity(problemIdentity) &&
    isPegSolitaireWorkload(workload) &&
    isPegSolitairePerformance(performance)
  );
}

export function createPegSolitairePlayRecord({
  difficulty,
  problemIdentity,
  startedAt,
  completedAt,
  result,
}: CreatePegSolitairePlayRecordInput): PegSolitairePlayRecord {
  const { elapsedMs, undoCount, restartCount, retractedJumpCount } = result;
  return {
    id: createPlayRecordId([
      PEG_SOLITAIRE_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: PEG_SOLITAIRE_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: PEG_SOLITAIRE_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: { ...result.workload },
      performance: { elapsedMs, undoCount, restartCount, retractedJumpCount },
    },
  };
}

export type PegSolitaireRecordedResult = {
  difficulty: PegSolitaireDifficulty;
  problemIdentity: PegSolitaireProblemIdentity;
  result: PegSolitaireResult;
};

export function restorePegSolitaireRecordedResult(
  record: PlayRecord,
): PegSolitaireRecordedResult | null {
  if (
    !isPegSolitairePlayRecord(record) ||
    !isCurrentPegSolitaireProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createPegSolitaireResult(performance, workload),
  };
}

const getPegSolitairePlayRecordScore = createPlayRecordValueReader(
  isPegSolitairePlayRecord,
  ({ payload: { workload, performance } }) =>
    calculatePegSolitairePlayScore({ ...performance, workload }).total,
);

const getPegSolitairePlayRecordTimeDelta = createPlayRecordValueReader(
  isPegSolitairePlayRecord,
  ({ payload: { workload, performance } }) =>
    calculatePegSolitaireTimeDeltaMs({
      elapsedMs: performance.elapsedMs,
      workload,
    }),
);

export const pegSolitairePlayRecordDefinition = createPlayRecordDefinition({
  gameId: PEG_SOLITAIRE_GAME_ID,
  isRecord: isPegSolitairePlayRecord,
  getScore: getPegSolitairePlayRecordScore,
  getTimeDelta: getPegSolitairePlayRecordTimeDelta,
});

export const _private = {
  getPegSolitairePlayRecordScore,
  getPegSolitairePlayRecordTimeDelta,
};
