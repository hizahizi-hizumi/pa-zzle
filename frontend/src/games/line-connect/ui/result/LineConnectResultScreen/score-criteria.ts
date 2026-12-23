import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
  type SpeedFormulaTerm,
} from "@/components/game-result-score-criteria";
import type { LineConnectResult } from "@/games/line-connect/play/use-line-connect-play";
import {
  LINE_CONNECT_REROUTE_PENALTY,
  LINE_CONNECT_SCORE_MAXIMUMS,
  LINE_CONNECT_SPEED_INITIAL_RECOGNITION_MS,
  LINE_CONNECT_SPEED_PER_CELL_MS,
  LINE_CONNECT_SPEED_PER_LINE_MS,
  LINE_CONNECT_SPEED_PER_LOOKAHEAD_MS,
  LINE_CONNECT_SPEED_PER_READING_MS,
} from "@/games/line-connect/score";
import { LINE_CONNECT_REROUTE_LABEL } from "@/games/line-connect/ui/score-vocabulary";

function listSpeedFormula({
  cellCount,
  lineCount,
  readingCount,
  lookaheadCount,
}: LineConnectResult["workload"]): SpeedFormulaTerm[] {
  const readingTerms = [
    {
      label: "先を読む所",
      count: readingCount - lookaheadCount,
      unit: "か所",
      durationMsPerUnit: LINE_CONNECT_SPEED_PER_READING_MS,
    },
    {
      label: "線をたどって先まで読む所",
      count: lookaheadCount,
      unit: "か所",
      durationMsPerUnit: LINE_CONNECT_SPEED_PER_LOOKAHEAD_MS,
    },
  ] as const satisfies readonly SpeedFormulaTerm[];
  return [
    {
      label: "盤面把握",
      durationMs: LINE_CONNECT_SPEED_INITIAL_RECOGNITION_MS,
    },
    {
      label: "マス",
      count: cellCount,
      unit: "マス",
      durationMsPerUnit: LINE_CONNECT_SPEED_PER_CELL_MS,
    },
    {
      label: "線",
      count: lineCount,
      unit: "本",
      durationMsPerUnit: LINE_CONNECT_SPEED_PER_LINE_MS,
    },
    ...readingTerms.filter(({ count }) => count > 0),
  ];
}

export function getLineConnectScoreCriteria(
  result: LineConnectResult,
): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: LINE_CONNECT_SCORE_MAXIMUMS.speed,
        rule: result.speedRule,
        formula: listSpeedFormula(result.workload),
      }),
    ),
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        LINE_CONNECT_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: LINE_CONNECT_REROUTE_LABEL,
            unit: "回",
            points: LINE_CONNECT_REROUTE_PENALTY,
          },
        ],
        [
          `${LINE_CONNECT_REROUTE_LABEL}は、つなぎ終えた線を別の道筋でつなぎ直した回数。つなぎ終える前に変えた線と、同じ道筋でつなぎ直した線は数えない。${formatOperationName("undo")}と${formatOperationName("restart")}の回数そのものは減点しない。`,
        ],
      ),
    ),
  ];
}
