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
import type { NurikabeDifficulty } from "@/games/nurikabe/difficulty";
import {
  createNurikabeResult,
  type NurikabeResult,
} from "@/games/nurikabe/play/use-nurikabe-play";
import {
  isCurrentNurikabeProblemIdentity,
  isNurikabeRecordedProblemIdentity,
  isNurikabeSolveWorkload,
  type NurikabeProblemIdentity,
  type NurikabeRecordedProblemIdentity,
  type NurikabeSolveWorkload,
} from "@/games/nurikabe/problem/problem";
import {
  calculateNurikabePlayScore,
  calculateNurikabeTimeDeltaMs,
} from "@/games/nurikabe/score";
import type { NurikabeSessionResult } from "@/games/nurikabe/session/session";

const NURIKABE_GAME_ID = "nurikabe";
const NURIKABE_PLAY_RECORD_PAYLOAD_VERSION = 2;
/** ほかのマスを触る前に消した壁も、0.5秒以内に押し直した分を除いて、消した壁に数えていた版。今の数え方での数が分からないので、評価と自己ベストに使わない。 */
const STRICTER_ERASURE_PAYLOAD_VERSION = 1;

type NurikabePlayRecordPayload = {
  difficulty: NurikabeDifficulty;
  problemIdentity: NurikabeRecordedProblemIdentity;
  workload: NurikabeSolveWorkload;
  performance: NurikabeSessionResult;
};

export type NurikabePlayRecord = PlayRecord & {
  gameId: typeof NURIKABE_GAME_ID;
  payloadVersion: typeof NURIKABE_PLAY_RECORD_PAYLOAD_VERSION;
  payload: NurikabePlayRecordPayload;
};

type RecognizedNurikabePlayRecord =
  | NurikabePlayRecord
  | (Omit<NurikabePlayRecord, "payloadVersion"> & {
      payloadVersion: typeof STRICTER_ERASURE_PAYLOAD_VERSION;
    });

type CreateNurikabePlayRecordInput = {
  difficulty: NurikabeDifficulty;
  problemIdentity: NurikabeProblemIdentity;
  workload: NurikabeSolveWorkload;
  startedAt: number;
  completedAt: number;
  result: NurikabeSessionResult;
};

function isNurikabePerformance(value: unknown): value is NurikabeSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.seaErasureCount) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.strokeCount) &&
    isNonNegativeInteger(value.undoCount) &&
    value.undoCount <= value.strokeCount
  );
}

export function isNurikabePlayRecord(
  record: PlayRecord,
): record is RecognizedNurikabePlayRecord {
  if (
    record.gameId !== NURIKABE_GAME_ID ||
    (record.payloadVersion !== STRICTER_ERASURE_PAYLOAD_VERSION &&
      record.payloadVersion !== NURIKABE_PLAY_RECORD_PAYLOAD_VERSION) ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isNurikabeRecordedProblemIdentity(problemIdentity) &&
    isNurikabeSolveWorkload(workload) &&
    isNurikabePerformance(performance)
  );
}

function isCurrentNurikabePlayRecord(
  record: PlayRecord,
): record is NurikabePlayRecord {
  return (
    isNurikabePlayRecord(record) &&
    record.payloadVersion === NURIKABE_PLAY_RECORD_PAYLOAD_VERSION
  );
}

export type NurikabeRecordedResult = {
  difficulty: NurikabeDifficulty;
  problemIdentity: NurikabeProblemIdentity;
  result: NurikabeResult;
};

export function restoreNurikabeRecordedResult(
  record: PlayRecord,
): NurikabeRecordedResult | null {
  if (
    !isCurrentNurikabePlayRecord(record) ||
    !isCurrentNurikabeProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createNurikabeResult(performance, workload),
  };
}

export function createNurikabePlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateNurikabePlayRecordInput): NurikabePlayRecord {
  return {
    id: createPlayRecordId([
      NURIKABE_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: NURIKABE_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: NURIKABE_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: {
        seaCellCount: workload.seaCellCount,
        roundCount: workload.roundCount,
        hardRoundCount: workload.hardRoundCount,
      },
      performance: {
        elapsedMs: result.elapsedMs,
        seaErasureCount: result.seaErasureCount,
        restartCount: result.restartCount,
        undoCount: result.undoCount,
        strokeCount: result.strokeCount,
      },
    },
  };
}

const getNurikabePlayRecordScore = createPlayRecordValueReader(
  isCurrentNurikabePlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateNurikabePlayScore({ ...performance, workload }).total,
);

const getNurikabePlayRecordTimeDelta = createPlayRecordValueReader(
  isCurrentNurikabePlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateNurikabeTimeDeltaMs({
      elapsedMs: performance.elapsedMs,
      workload,
    }),
);

export const nurikabePlayRecordDefinition = createPlayRecordDefinition({
  gameId: NURIKABE_GAME_ID,
  isRecord: isNurikabePlayRecord,
  getScore: getNurikabePlayRecordScore,
  getTimeDelta: getNurikabePlayRecordTimeDelta,
  additionalMetrics: [
    {
      id: "sea-erasure-count",
      direction: "lower",
      getValue: createPlayRecordValueReader(
        isCurrentNurikabePlayRecord,
        ({ payload }) => payload.performance.seaErasureCount,
      ),
    },
  ],
  getClearCounts: ({ payload }) => ({
    mistakeCount: payload.performance.seaErasureCount,
  }),
});

export const _private = {
  getNurikabePlayRecordScore,
  getNurikabePlayRecordTimeDelta,
};
