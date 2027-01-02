import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { NumberPyramidResult } from "@/games/number-pyramid/play/use-number-pyramid-play";
import {
  NUMBER_PYRAMID_CORRECTION_PENALTY,
  NUMBER_PYRAMID_SCORE_MAXIMUMS,
  NUMBER_PYRAMID_SPEED_INITIAL_RECOGNITION_MS,
  NUMBER_PYRAMID_SPEED_PER_KEY_PRESS_MS,
  NUMBER_PYRAMID_SPEED_PER_READING_MS,
  NUMBER_PYRAMID_SPEED_PER_SUM_MS,
  NUMBER_PYRAMID_SPEED_PER_TRIED_NUMBER_MS,
} from "@/games/number-pyramid/score";
import { NUMBER_PYRAMID_CORRECTION_LABEL } from "@/games/number-pyramid/ui/score-vocabulary";

export function getNumberPyramidScoreCriteria({
  speedRule,
  workload,
}: NumberPyramidResult): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: NUMBER_PYRAMID_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        formula: [
          {
            label: "盤面把握",
            durationMs: NUMBER_PYRAMID_SPEED_INITIAL_RECOGNITION_MS,
          },
          {
            label: "押す操作",
            count: workload.keyPressCount,
            unit: "回",
            durationMsPerUnit: NUMBER_PYRAMID_SPEED_PER_KEY_PRESS_MS,
          },
          {
            label: "足し算と引き算",
            count: workload.sumCount,
            unit: "回",
            durationMsPerUnit: NUMBER_PYRAMID_SPEED_PER_SUM_MS,
          },
          {
            label: "入る組を考える所",
            count: workload.readingCount,
            unit: "か所",
            durationMsPerUnit: NUMBER_PYRAMID_SPEED_PER_READING_MS,
          },
          {
            label: "組を探すときに確かめる数",
            count: workload.triedCount,
            unit: "個",
            durationMsPerUnit: NUMBER_PYRAMID_SPEED_PER_TRIED_NUMBER_MS,
          },
        ],
      }),
    ),
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        NUMBER_PYRAMID_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: NUMBER_PYRAMID_CORRECTION_LABEL,
            unit: "回",
            points: NUMBER_PYRAMID_CORRECTION_PENALTY,
          },
        ],
        [
          `${NUMBER_PYRAMID_CORRECTION_LABEL}は、一度入れた数を消すか変えること。${formatOperationName("undo")}・${formatOperationName("restart")}で消えたときも同じ。`,
          "続けて消したり変えたりした数は、ほかの空いたマスに数を入れるまで、まとめて1回と数える。その間に同じマスの数をもう一度消すか変えると、もう1回と数える。",
          "入れた後に、ほかのマスを選ばずに消すか変えるときは、1マスにつき1回まで数えない。",
        ],
      ),
    ),
  ];
}
