import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
  type SpeedFormulaTerm,
} from "@/components/game-result-score-criteria";
import type { FleetPuzzleResult } from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import {
  countFleetPuzzleStallsByWeight,
  FLEET_PUZZLE_RETRACTED_SHIP_PENALTY,
  FLEET_PUZZLE_SCORE_MAXIMUMS,
  FLEET_PUZZLE_SPEED_INITIAL_RECOGNITION_MS,
  FLEET_PUZZLE_SPEED_PER_DEEP_LOOKAHEAD_MS,
  FLEET_PUZZLE_SPEED_PER_HIDDEN_CELL_MS,
  FLEET_PUZZLE_SPEED_PER_PLAIN_STALL_MS,
  FLEET_PUZZLE_SPEED_PER_SINGLE_LOOKAHEAD_MS,
} from "@/games/fleet-puzzle/score";
import { FLEET_PUZZLE_RETRACTED_SHIP_LABEL } from "@/games/fleet-puzzle/ui/score-vocabulary";

function listSpeedFormula(
  workload: FleetPuzzleResult["workload"],
): SpeedFormulaTerm[] {
  const { plainStallCount, singleLookaheadCount, deepLookaheadCount } =
    countFleetPuzzleStallsByWeight(workload);
  const stallTerms = [
    {
      label: "形と一覧の残りの船まで考える所",
      count: plainStallCount,
      unit: "回",
      durationMsPerUnit: FLEET_PUZZLE_SPEED_PER_PLAIN_STALL_MS,
    },
    {
      label: "1手先まで考える所",
      count: singleLookaheadCount,
      unit: "回",
      durationMsPerUnit: FLEET_PUZZLE_SPEED_PER_SINGLE_LOOKAHEAD_MS,
    },
    {
      label: "2手先まで考える所",
      count: deepLookaheadCount,
      unit: "回",
      durationMsPerUnit: FLEET_PUZZLE_SPEED_PER_DEEP_LOOKAHEAD_MS,
    },
  ] as const satisfies readonly SpeedFormulaTerm[];
  return [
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
    ...stallTerms.filter(({ count }) => count > 0),
  ];
}

export function getFleetPuzzleScoreCriteria({
  speedRule,
  workload,
}: FleetPuzzleResult): GameResultScoreCriteria {
  const undo = formatOperationName("undo");
  const restart = formatOperationName("restart");
  return [
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        FLEET_PUZZLE_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: FLEET_PUZZLE_RETRACTED_SHIP_LABEL,
            unit: "回",
            points: FLEET_PUZZLE_RETRACTED_SHIP_PENALTY,
          },
        ],
        [
          `${FLEET_PUZZLE_RETRACTED_SHIP_LABEL}は、船を置いてほかのマスを変えた後に、その船が1マスでも消えた回数。1隻は何マス消えても1回。置いてすぐ、続けて押すか${undo}で消せば数えない。`,
          `${undo}で消えた船も同じに数え、${restart}では置いてすぐの船も数える。`,
        ],
      ),
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: FLEET_PUZZLE_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        formula: listSpeedFormula(workload),
        notes: ["海を付けたかどうかは点に関わらない。"],
      }),
    ),
  ];
}
