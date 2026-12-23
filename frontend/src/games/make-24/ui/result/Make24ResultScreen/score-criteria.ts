import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { Make24Result } from "@/games/make-24/play/use-make-24-play";
import { MAKE_24_SCORE_MAXIMUMS } from "@/games/make-24/score";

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
          "基準時間は、この問題で24になる作り方の気づきにくさと、1手目の当たりの少なさで決まる。",
          `${formatOperationName("undo")}・${formatOperationName("restart")}では減点しない。`,
        ],
      }),
    ),
  ];
}
