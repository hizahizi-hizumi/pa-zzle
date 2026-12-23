import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { TentsResult } from "@/games/tents/play/use-tents-play";
import {
  TENTS_REMOVED_TENT_PENALTY,
  TENTS_SCORE_MAXIMUMS,
  TENTS_SPEED_INITIAL_RECOGNITION_MS,
  TENTS_SPEED_PER_TREE_MS,
} from "@/games/tents/score";
import {
  TENTS_REMOVED_TENT_LABEL,
  TENTS_TREE_LABEL,
} from "@/games/tents/ui/score-vocabulary";

export function getTentsScoreCriteria(
  result: TentsResult,
): GameResultScoreCriteria {
  const undo = formatOperationName("undo");
  const restart = formatOperationName("restart");
  return [
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        TENTS_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: TENTS_REMOVED_TENT_LABEL,
            unit: "個",
            points: TENTS_REMOVED_TENT_PENALTY,
          },
        ],
        [
          `${TENTS_REMOVED_TENT_LABEL}は、テントを張ってほかのマスか${restart}を押した後に消えたテントの数。${undo}で消えたテントも数える。同じマスを続けて押して草にしたテントは数えない。${undo}と${restart}の回数そのものは減点しない。`,
        ],
      ),
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: TENTS_SCORE_MAXIMUMS.speed,
        rule: result.speedRule,
        formula: [
          {
            label: "盤面把握",
            durationMs: TENTS_SPEED_INITIAL_RECOGNITION_MS,
          },
          {
            label: TENTS_TREE_LABEL,
            count: result.workload.treeCount,
            unit: "本",
            durationMsPerUnit: TENTS_SPEED_PER_TREE_MS,
          },
        ],
      }),
    ),
  ];
}
