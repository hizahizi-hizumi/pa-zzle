import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { TangramResult } from "@/games/tangram/play/use-tangram-play";
import { TANGRAM_SCORE_MAXIMUMS } from "@/games/tangram/score";

export function getTangramScoreCriteria({
  speedRule,
}: TangramResult): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: TANGRAM_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        notes: [
          "基準時間は、この問題で、途中まで埋まっても残りのピースが入らなくなる置き方の多さで決まる。",
          `ピースの置き直し・回した回数・裏返した回数・${formatOperationName("restart")}では減点しない。`,
        ],
      }),
    ),
  ];
}
