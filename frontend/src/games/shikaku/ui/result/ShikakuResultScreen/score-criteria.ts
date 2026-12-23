import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
  type SpeedFormulaTerm,
} from "@/components/game-result-score-criteria";
import type { ShikakuResult } from "@/games/shikaku/play/use-shikaku-play";
import {
  calculateShikakuAccuracyScore,
  SHIKAKU_SCORE_MAXIMUMS,
  SHIKAKU_SPEED_INITIAL_RECOGNITION_MS,
  SHIKAKU_SPEED_PER_BASIC_READING_MS,
  SHIKAKU_SPEED_PER_CLUE_MS,
  SHIKAKU_SPEED_PER_DEEP_LOOKAHEAD_MS,
  SHIKAKU_SPEED_PER_ONE_AHEAD_MS,
} from "@/games/shikaku/score";
import {
  SHIKAKU_MISPLACED_RECTANGLE_DEFINITION,
  SHIKAKU_MISPLACED_RECTANGLE_LABEL,
} from "@/games/shikaku/ui/score-vocabulary";

const exampleMisplacedCounts = [1, 3, 10] as const;

function describeAccuracyCriterion(clueCount: number): string {
  const examples = exampleMisplacedCounts
    .map(
      (count) =>
        `${count}回で${calculateShikakuAccuracyScore(count, clueCount)}点`,
    )
    .join("、");
  return [
    `${SHIKAKU_MISPLACED_RECTANGLE_LABEL}が無ければ${SHIKAKU_SCORE_MAXIMUMS.accuracy}点。増えるほど下がる（四角${clueCount}個のこの問題では、${examples}）。`,
    `${SHIKAKU_MISPLACED_RECTANGLE_LABEL}は、${SHIKAKU_MISPLACED_RECTANGLE_DEFINITION}`,
    `${formatOperationName("undo")}・${formatOperationName("restart")}で消した四角も数えるが、使った回数では下がらない。`,
    "赤い四角は数えない。",
  ].join("");
}

function listSpeedFormula({
  clueCount,
  basicReadingCount,
  oneAheadCount,
  deepLookaheadCount,
}: ShikakuResult["workload"]): SpeedFormulaTerm[] {
  const lookaheadTerms = [
    {
      label: "1手先を読む所",
      count: oneAheadCount,
      unit: "回",
      durationMsPerUnit: SHIKAKU_SPEED_PER_ONE_AHEAD_MS,
    },
    {
      label: "2手先以上を読む所",
      count: deepLookaheadCount,
      unit: "回",
      durationMsPerUnit: SHIKAKU_SPEED_PER_DEEP_LOOKAHEAD_MS,
    },
  ] as const satisfies readonly SpeedFormulaTerm[];
  return [
    { label: "盤面把握", durationMs: SHIKAKU_SPEED_INITIAL_RECOGNITION_MS },
    {
      label: "四角",
      count: clueCount,
      unit: "個",
      durationMsPerUnit: SHIKAKU_SPEED_PER_CLUE_MS,
    },
    {
      label: "決められる所を探し直す",
      count: basicReadingCount,
      unit: "回",
      durationMsPerUnit: SHIKAKU_SPEED_PER_BASIC_READING_MS,
    },
    ...lookaheadTerms.filter(({ count }) => count > 0),
  ];
}

export function getShikakuScoreCriteria({
  speedRule,
  workload,
}: ShikakuResult): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "accuracy",
      describeAccuracyCriterion(workload.clueCount),
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: SHIKAKU_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        formula: listSpeedFormula(workload),
      }),
    ),
  ];
}
