import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  getPlayRecordMetricValue,
  PLAY_SCORE_METRIC_ID,
  type PlayRecordClearPerformance,
  type PlayRecordDefinition,
} from "@/features/records/play-record-definition";
import { type DifficultyLevel, parseDifficultyLevel } from "@/games/difficulty";

export type ClearedProblemSource = {
  id: string;
  recordProblemPlayTarget: (
    record: PlayRecord,
  ) => { difficulty: string; problemId: ProblemId } | null;
  playRecordDefinition: PlayRecordDefinition;
};

export type ClearedProblem = {
  difficulty: DifficultyLevel;
  problemId: ProblemId;
  score: number;
  performance: PlayRecordClearPerformance;
};

export function toClearedProblem(
  record: PlayRecord,
  source: ClearedProblemSource,
): ClearedProblem | null {
  if (record.gameId !== source.id) return null;
  const target = source.recordProblemPlayTarget(record);
  const difficulty = parseDifficultyLevel(target?.difficulty);
  const score = getPlayRecordMetricValue(
    record,
    source.playRecordDefinition,
    PLAY_SCORE_METRIC_ID,
  );
  const performance = source.playRecordDefinition.getClearPerformance(record);
  if (
    target === null ||
    difficulty === undefined ||
    score === null ||
    !Number.isFinite(score) ||
    score < 0 ||
    score > 100 ||
    performance === null
  ) {
    return null;
  }
  return { difficulty, problemId: target.problemId, score, performance };
}
