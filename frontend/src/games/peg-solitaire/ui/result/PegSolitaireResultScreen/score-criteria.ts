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
  PEG_SOLITAIRE_SPEED_PER_EXTRA_READ_POSITION_MS,
  PEG_SOLITAIRE_SPEED_PER_JUMP_MS,
  PEG_SOLITAIRE_SPEED_PER_READ_POSITION_MS,
  PEG_SOLITAIRE_SPEED_READ_POSITION_LIMIT,
  splitPegSolitaireReadPositions,
} from "@/games/peg-solitaire/score";
import { PEG_SOLITAIRE_RETRACTED_JUMP_LABEL } from "@/games/peg-solitaire/ui/score-vocabulary";

const READ_POSITION_LABEL = "考える並び";

export function getPegSolitaireScoreCriteria({
  speedRule,
  workload,
}: PegSolitaireResult): GameResultScoreCriteria {
  const { countWithinLimit, extraCount } =
    splitPegSolitaireReadPositions(workload);
  const hasTraps = countWithinLimit > 0;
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
          `${formatOperationName("undo")}は1手、${formatOperationName("restart")}は最初の並びまで戻した手をすべて数える。`,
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
                  count: countWithinLimit,
                  unit: "種類",
                  durationMsPerUnit: PEG_SOLITAIRE_SPEED_PER_READ_POSITION_MS,
                } as const,
              ]
            : []),
          ...(extraCount > 0
            ? [
                {
                  label: `${PEG_SOLITAIRE_SPEED_READ_POSITION_LIMIT}種類を超えた分`,
                  count: extraCount,
                  unit: "種類",
                  durationMsPerUnit:
                    PEG_SOLITAIRE_SPEED_PER_EXTRA_READ_POSITION_MS,
                } as const,
              ]
            : []),
        ],
        notes: hasTraps
          ? [
              `${READ_POSITION_LABEL}は、間違いの手だと気づくまでに、頭の中で考えるペグの並びの数。`,
            ]
          : [],
      }),
    ),
  ];
}
