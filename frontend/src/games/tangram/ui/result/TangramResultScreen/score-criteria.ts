import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { TangramResult } from "@/games/tangram/play/use-tangram-play";
import {
  TANGRAM_SCORE_MAXIMUMS,
  TANGRAM_SPEED_BASE_MS,
  TANGRAM_SPEED_PER_HIDDEN_CORNER_MS,
} from "@/games/tangram/score";

export function getTangramScoreCriteria({
  speedRule,
  workload,
}: TangramResult): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: TANGRAM_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        formula: [
          { label: "盤面把握と7枚の操作", durationMs: TANGRAM_SPEED_BASE_MS },
          {
            label: "影の輪郭に見えないピースの角",
            count: workload.hiddenCornerCount,
            unit: "か所",
            durationMsPerUnit: TANGRAM_SPEED_PER_HIDDEN_CORNER_MS,
          },
        ],
        notes: [
          "式の数はこの問題で決まり、解き方では変わらない。",
          `ピースの置き直し・回した回数・裏返した回数・${formatOperationName("restart")}では減点しない。`,
        ],
      }),
    ),
  ];
}
