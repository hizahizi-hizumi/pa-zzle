import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { RopeUntangleResult } from "@/games/rope-untangle/play/use-rope-untangle-play";
import {
  countRopeUntangleImaginedMoves,
  ROPE_UNTANGLE_HALF_SCORE_EXTRA_MOVES,
  ROPE_UNTANGLE_SCORE_MAXIMUMS,
  ROPE_UNTANGLE_SPEED_PER_IMAGINED_MOVE_MS,
  ROPE_UNTANGLE_SPEED_PER_MINIMUM_MOVE_MS,
  ROPE_UNTANGLE_SPEED_READING_MS,
} from "@/games/rope-untangle/score";

function describeEfficiencyCriterion(minimumMoveCount: number): string {
  const maximum = ROPE_UNTANGLE_SCORE_MAXIMUMS.efficiency;
  const half = ROPE_UNTANGLE_HALF_SCORE_EXTRA_MOVES;
  return `最短の${minimumMoveCount}手で${maximum}点。最短より多い手数が増えるほど ${half} ÷ (${half} + 最短より多い手数) の割合で減らし、${minimumMoveCount + half}手で${maximum / 2}点。手数には${formatOperationName("undo")}で取り消した手と${formatOperationName("restart")}前の手も含む。`;
}

export function getRopeUntangleScoreCriteria({
  speedRule,
  workload,
}: RopeUntangleResult): GameResultScoreCriteria {
  const imaginedMoveCount = countRopeUntangleImaginedMoves(workload);
  return [
    createScoreItemCriterion(
      "efficiency",
      describeEfficiencyCriterion(workload.minimumMoveCount),
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: ROPE_UNTANGLE_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        formula: [
          { label: "盤面を読む", durationMs: ROPE_UNTANGLE_SPEED_READING_MS },
          {
            label: "最短",
            count: workload.minimumMoveCount,
            unit: "手",
            durationMsPerUnit: ROPE_UNTANGLE_SPEED_PER_MINIMUM_MOVE_MS,
          },
          ...(imaginedMoveCount === 0
            ? []
            : [
                // 頭の中で進める手の数は、盤面からも最短の手数からも分からないので、掛けた後の時間だけを言う。
                {
                  label: "先の手まで考える",
                  durationMs:
                    imaginedMoveCount *
                    ROPE_UNTANGLE_SPEED_PER_IMAGINED_MOVE_MS,
                },
              ]),
        ],
      }),
    ),
  ];
}
