import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { Make24Result } from "@/games/make-24/play/use-make-24-play";
import { MAKE_24_SCORE_MAXIMUMS } from "@/games/make-24/score";
import { MAKE_24_MISSED_TARGET_LABEL } from "@/games/make-24/ui/score-vocabulary";

export function getMake24ScoreCriteria({
  speedRule,
}: Make24Result): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: MAKE_24_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        notes: [
          "基準時間は、24の作り方の思いつきにくさ、どの2つの数から計算するかの迷いやすさ、式の長さで決まる。",
          `${MAKE_24_MISSED_TARGET_LABEL}・${formatOperationName("restart")}では減点しない。`,
        ],
      }),
    ),
  ];
}
