import {
  createPlayRecordId,
  type PlayRecord,
} from "@/features/records/play-record";
import type { PlayRecordDefinition } from "@/features/records/play-record-definition";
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
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@/lib/type-guards";

const NURIKABE_GAME_ID = "nurikabe";
const NURIKABE_PLAY_RECORD_PAYLOAD_VERSION = 1;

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

type CreateNurikabePlayRecordInput = {
  difficulty: NurikabeDifficulty;
  problemIdentity: NurikabeProblemIdentity;
  workload: NurikabeSolveWorkload;
  startedAt: number;
  completedAt: number;
  result: NurikabeSessionResult;
};

/** 待ったは1回ごとに1回以上の押す操作を取り消すので、押した回数を超えない。 */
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
): record is NurikabePlayRecord {
  if (
    record.gameId !== NURIKABE_GAME_ID ||
    record.payloadVersion !== NURIKABE_PLAY_RECORD_PAYLOAD_VERSION ||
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

export type NurikabeRecordedResult = {
  difficulty: NurikabeDifficulty;
  problemIdentity: NurikabeProblemIdentity;
  result: NurikabeResult;
};

export function restoreNurikabeRecordedResult(
  record: PlayRecord,
): NurikabeRecordedResult | null {
  if (
    !isNurikabePlayRecord(record) ||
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

export function getNurikabePlayRecordScore(record: PlayRecord): number | null {
  if (!isNurikabePlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateNurikabePlayScore({ ...performance, workload }).total;
}

export function getNurikabePlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isNurikabePlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateNurikabeTimeDeltaMs({
    elapsedMs: performance.elapsedMs,
    workload,
  });
}

export type NurikabePlayRecordMetricId =
  | "play-score"
  | "time-delta-ms"
  | "sea-erasure-count";

export const nurikabePlayRecordDefinition = {
  gameId: NURIKABE_GAME_ID,
  isRecord: isNurikabePlayRecord,
  getComparisonKey(record) {
    return isNurikabePlayRecord(record) ? record.payload.difficulty : null;
  },
  /** 消した海を、図鑑の成績の絞り込みのミスに当てる。正確さの減点に使う事実と同じ。 */
  getClearPerformance(record) {
    if (!isNurikabePlayRecord(record)) {
      return null;
    }
    const { elapsedMs, seaErasureCount } = record.payload.performance;
    return { elapsedMs, mistakeCount: seaErasureCount };
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getNurikabePlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getNurikabePlayRecordTimeDelta,
    },
    {
      id: "sea-erasure-count",
      direction: "lower",
      getValue(record) {
        return isNurikabePlayRecord(record)
          ? record.payload.performance.seaErasureCount
          : null;
      },
    },
  ],
} satisfies PlayRecordDefinition<NurikabePlayRecordMetricId>;
