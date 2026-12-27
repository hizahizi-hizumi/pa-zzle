import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { PackingPuzzleResult } from "@/games/packing-puzzle/play/use-packing-puzzle-play";
import {
  PACKING_PUZZLE_SCORE_MAXIMUMS,
  PACKING_PUZZLE_SPEED_INITIAL_RECOGNITION_MS,
  PACKING_PUZZLE_SPEED_PER_IMAGINED_PLACEMENT_MS,
  PACKING_PUZZLE_SPEED_PER_LOOKAHEAD_STEP_MS,
  PACKING_PUZZLE_SPEED_PER_PIECE_MS,
  PACKING_PUZZLE_SPEED_PER_ROTATION_MS,
} from "@/games/packing-puzzle/score";

export function getPackingPuzzleScoreCriteria({
  speedRule,
  workload,
}: PackingPuzzleResult): GameResultScoreCriteria {
  const readingTerms = [
    {
      label: "見ただけでは入るピースが決まらない",
      count: workload.lookaheadStepCount,
      unit: "か所",
      durationMsPerUnit: PACKING_PUZZLE_SPEED_PER_LOOKAHEAD_STEP_MS,
    },
    {
      label: "頭の中でピースを当ててみる",
      count: workload.imaginedPlacementCount,
      unit: "回",
      durationMsPerUnit: PACKING_PUZZLE_SPEED_PER_IMAGINED_PLACEMENT_MS,
    },
  ] as const;
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: PACKING_PUZZLE_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        formula: [
          {
            label: "盤面把握",
            durationMs: PACKING_PUZZLE_SPEED_INITIAL_RECOGNITION_MS,
          },
          {
            label: "ピース",
            count: workload.pieceCount,
            unit: "個",
            durationMsPerUnit: PACKING_PUZZLE_SPEED_PER_PIECE_MS,
          },
          {
            label: "答えの向きまで回す",
            count: workload.rotationCount,
            unit: "回",
            durationMsPerUnit: PACKING_PUZZLE_SPEED_PER_ROTATION_MS,
          },
          ...readingTerms.filter(({ count }) => count > 0),
        ],
        notes: [
          "式の数はこの問題で決まり、解き方では変わらない。",
          `ピースの置き直し・回した回数・${formatOperationName("restart")}では減点しない。`,
        ],
      }),
    ),
  ];
}
