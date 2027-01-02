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
            label: "当てはめる数",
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
            subject: "入れ直し",
            unit: "回",
            points: NUMBER_PYRAMID_CORRECTION_PENALTY,
          },
        ],
        [
          `入れ直しは、一度入れた数を消すか変えること。${formatOperationName("undo")}・${formatOperationName("restart")}で消えたときも同じ。`,
          "次の数を入れるまでは、数をいくつ続けて消しても1回と数える。1つの数を変えて、それに合わせて上か下のマスの数も変えたときや、いちばん下の段の2マスの数を入れ替えたときも、1回と数える。",
          "入れた後に、ほかのマスを選ばずに消すか変えるときは、1マスにつき1回まで数えない。",
        ],
      ),
    ),
  ];
}
