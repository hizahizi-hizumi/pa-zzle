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
  PACKING_PUZZLE_SPEED_PER_PIECE_MS,
  PACKING_PUZZLE_SPEED_PER_ROTATION_MS,
} from "@/games/packing-puzzle/score";

export function getPackingPuzzleScoreCriteria({
  speedRule,
  workload,
}: PackingPuzzleResult): GameResultScoreCriteria {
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
            label: "ピースを回す",
            count: workload.rotationCount,
            unit: "回",
            durationMsPerUnit: PACKING_PUZZLE_SPEED_PER_ROTATION_MS,
          },
        ],
        notes: [
          `ピースの置き直し・回した回数・${formatOperationName("restart")}では減点しない。`,
        ],
      }),
    ),
  ];
}
