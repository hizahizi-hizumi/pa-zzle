import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describeSpeedScoreCriterion,
} from "@/components/game-result-score-criteria";
import type { KotobaAteResult } from "@/games/kotoba-ate/play/use-kotoba-ate-play";
import {
  KOTOBA_ATE_EXTRA_GUESS_PENALTY,
  KOTOBA_ATE_SCORE_MAXIMUMS,
  KOTOBA_ATE_TARGET_GUESS_COUNT,
} from "@/games/kotoba-ate/score";

export function getKotobaAteScoreCriteria({
  speedRule,
}: Pick<KotobaAteResult, "speedRule">): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "efficiency",
      `目安の${KOTOBA_ATE_TARGET_GUESS_COUNT}回以内に当てれば${KOTOBA_ATE_SCORE_MAXIMUMS.efficiency}点。目安を超えると、1回につき${KOTOBA_ATE_EXTRA_GUESS_PENALTY}点を減らす。意味の無い並びを決定した1回も、ほかの1回と同じに数える。`,
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: KOTOBA_ATE_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        notes: ["基準時間は、言葉の文字数で決まる。"],
      }),
    ),
  ];
}
