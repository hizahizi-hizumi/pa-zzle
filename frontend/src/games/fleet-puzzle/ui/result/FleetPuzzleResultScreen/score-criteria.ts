import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { FleetPuzzleResult } from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import {
  FLEET_PUZZLE_SCORE_MAXIMUMS,
  FLEET_PUZZLE_SPEED_INITIAL_RECOGNITION_MS,
  FLEET_PUZZLE_SPEED_PER_HIDDEN_CELL_MS,
} from "@/games/fleet-puzzle/score";

export function getFleetPuzzleScoreCriteria({
  speedRule,
  workload,
}: FleetPuzzleResult): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: FLEET_PUZZLE_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        formula: [
          {
            label: "盤面把握",
            durationMs: FLEET_PUZZLE_SPEED_INITIAL_RECOGNITION_MS,
          },
          {
            label: "最初は見えていないマス",
            count: workload.hiddenCellCount,
            unit: "マス",
            durationMsPerUnit: FLEET_PUZZLE_SPEED_PER_HIDDEN_CELL_MS,
          },
        ],
        notes: [
          `${formatOperationName("undo")}・${formatOperationName("restart")}・海の付け方では減点しない。`,
        ],
      }),
    ),
  ];
}
