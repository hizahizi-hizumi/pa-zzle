import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { PegSolitaireResult } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import {
  countPegSolitaireRequiredJumps,
  PEG_SOLITAIRE_RETRACTED_JUMP_PENALTY,
  PEG_SOLITAIRE_SCORE_MAXIMUMS,
  PEG_SOLITAIRE_SPEED_INITIAL_RECOGNITION_MS,
  PEG_SOLITAIRE_SPEED_PER_JUMP_MS,
  PEG_SOLITAIRE_SPEED_PER_READ_POSITION_MS,
} from "@/games/peg-solitaire/score";
import { PEG_SOLITAIRE_RETRACTED_JUMP_LABEL } from "@/games/peg-solitaire/ui/score-vocabulary";

const READ_POSITION_LABEL = "見比べる並び";

export function getPegSolitaireScoreCriteria({
  speedRule,
  workload,
}: PegSolitaireResult): GameResultScoreCriteria {
  const hasTraps = workload.readPositionCount > 0;
  return [
    createScoreItemCriterion(
      "stability",
      describePenaltyScoreCriterion(
        PEG_SOLITAIRE_SCORE_MAXIMUMS.stability,
        [
          {
            subject: PEG_SOLITAIRE_RETRACTED_JUMP_LABEL,
            unit: "手",
            points: PEG_SOLITAIRE_RETRACTED_JUMP_PENALTY,
          },
        ],
        [
          `取り消した手は、${formatOperationName("undo")}で取り消した手と、${formatOperationName("restart")}でなくなった手。`,
        ],
      ),
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: PEG_SOLITAIRE_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        formula: [
          {
            label: "盤面把握",
            durationMs: PEG_SOLITAIRE_SPEED_INITIAL_RECOGNITION_MS,
          },
          {
            label: "跳ぶ回数",
            count: countPegSolitaireRequiredJumps(workload),
            unit: "回",
            durationMsPerUnit: PEG_SOLITAIRE_SPEED_PER_JUMP_MS,
          },
          ...(hasTraps
            ? [
                {
                  label: READ_POSITION_LABEL,
                  count: workload.readPositionCount,
                  unit: "種類",
                  durationMsPerUnit: PEG_SOLITAIRE_SPEED_PER_READ_POSITION_MS,
                } as const,
              ]
            : []),
        ],
        notes: hasTraps
          ? [
              `${READ_POSITION_LABEL}は、間違いの手だと気づくまでに、頭の中で思い描くペグの並びの数。`,
            ]
          : [],
      }),
    ),
  ];
}
