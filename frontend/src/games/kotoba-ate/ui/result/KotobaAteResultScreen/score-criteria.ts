import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describeSpeedScoreCriterion,
} from "@/components/game-result-score-criteria";
import type { KotobaAteResult } from "@/games/kotoba-ate/play/use-kotoba-ate-play";
import {
  KOTOBA_ATE_EXTRA_GUESS_PENALTY,
  KOTOBA_ATE_SCORE_MAXIMUMS,
} from "@/games/kotoba-ate/score";

export function getKotobaAteScoreCriteria({
  targetGuessCount,
  speedRule,
}: Pick<
  KotobaAteResult,
  "targetGuessCount" | "speedRule"
>): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "efficiency",
      `この問題の目安の${targetGuessCount}回以内に当てれば${KOTOBA_ATE_SCORE_MAXIMUMS.efficiency}点。目安を超えると、1回につき${KOTOBA_ATE_EXTRA_GUESS_PENALTY}点を減らす。答えではないと分かっている言葉を決定した1回も、ほかの1回と同じに数える。`,
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: KOTOBA_ATE_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        notes: ["基準時間は、この問題の目安の回数で決まる。"],
      }),
    ),
  ];
}
