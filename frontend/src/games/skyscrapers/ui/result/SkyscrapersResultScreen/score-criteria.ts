import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
  type SpeedFormulaTerm,
} from "@/components/game-result-score-criteria";
import type { SkyscrapersResult } from "@/games/skyscrapers/play/use-skyscrapers-play";
import {
  SKYSCRAPERS_RETRACTION_PENALTY,
  SKYSCRAPERS_SCORE_MAXIMUMS,
  SKYSCRAPERS_SPEED_INITIAL_RECOGNITION_MS,
  SKYSCRAPERS_SPEED_PER_BUILDING_MS,
  SKYSCRAPERS_SPEED_PER_CROSS_CHECK_MS,
  SKYSCRAPERS_SPEED_PER_HEAVY_STALL_MS,
  SKYSCRAPERS_SPEED_PER_LIGHT_STALL_MS,
} from "@/games/skyscrapers/score";
import {
  SKYSCRAPERS_BUILDING_UNIT,
  SKYSCRAPERS_RETRACTION_LABEL,
  SKYSCRAPERS_RETRACTION_UNIT,
} from "@/games/skyscrapers/ui/score-vocabulary";

function listSpeedFormula({
  buildingCount,
  lightStallCount,
  heavyStallCount,
  crossCheckCount,
}: SkyscrapersResult["workload"]): SpeedFormulaTerm[] {
  const stallTerms = [
    {
      label: "並びを読む所",
      count: lightStallCount,
      unit: "か所",
      durationMsPerUnit: SKYSCRAPERS_SPEED_PER_LIGHT_STALL_MS,
    },
    {
      label: "多くの並びを読む所",
      count: heavyStallCount,
      unit: "か所",
      durationMsPerUnit: SKYSCRAPERS_SPEED_PER_HEAVY_STALL_MS,
    },
    {
      label: "縦と横を突き合わせる所",
      count: crossCheckCount,
      unit: "か所",
      durationMsPerUnit: SKYSCRAPERS_SPEED_PER_CROSS_CHECK_MS,
    },
  ] as const satisfies readonly SpeedFormulaTerm[];
  return [
    { label: "盤面把握", durationMs: SKYSCRAPERS_SPEED_INITIAL_RECOGNITION_MS },
    {
      label: "建てるビル",
      count: buildingCount,
      unit: SKYSCRAPERS_BUILDING_UNIT,
      durationMsPerUnit: SKYSCRAPERS_SPEED_PER_BUILDING_MS,
    },
    ...stallTerms.filter(({ count }) => count > 0),
  ];
}

export function getSkyscrapersScoreCriteria(
  result: SkyscrapersResult,
): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: SKYSCRAPERS_SCORE_MAXIMUMS.speed,
        rule: result.speedRule,
        formula: listSpeedFormula(result.workload),
      }),
    ),
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        SKYSCRAPERS_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: SKYSCRAPERS_RETRACTION_LABEL,
            unit: SKYSCRAPERS_RETRACTION_UNIT,
            points: SKYSCRAPERS_RETRACTION_PENALTY,
          },
        ],
        [
          `${SKYSCRAPERS_RETRACTION_LABEL}は、ほかのマスを選んだ後で、建てたビルを消すか別の高さに変えること。${formatOperationName("undo")}や${formatOperationName("restart")}で消えても同じに数える。`,
          "間に何も建てずに続けて消したビルは、まとめて1回。別の高さに変えたビルを元の高さへ戻す分は数えないが、数えた分も減らない。",
          "ほかのマスを選ぶ前に、同じマスで高さを変えた分は数えない。",
        ],
      ),
    ),
  ];
}
