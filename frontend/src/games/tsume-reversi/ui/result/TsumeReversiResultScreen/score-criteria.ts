import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { TsumeReversiResult } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import {
  TSUME_REVERSI_SCORE_MAXIMUMS,
  TSUME_REVERSI_SPEED_INITIAL_RECOGNITION_MS,
  TSUME_REVERSI_SPEED_PER_BLACK_TURN_MS,
  TSUME_REVERSI_WRONG_MOVE_PENALTY,
} from "@/games/tsume-reversi/score";

export function getTsumeReversiScoreCriteria({
  speedRule,
  workload,
}: TsumeReversiResult): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        TSUME_REVERSI_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: "はずれの手",
            unit: "回",
            points: TSUME_REVERSI_WRONG_MOVE_PENALTY,
          },
        ],
        [
          "0点を下回らない。はずれの手は、打つ前は全部黒にできたのに、白の打ち返しによってはできなくなった手。同じ盤面で同じ手を打ち直しても1回と数える。",
        ],
      ),
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: TSUME_REVERSI_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        formula: [
          {
            label: "盤面把握",
            durationMs: TSUME_REVERSI_SPEED_INITIAL_RECOGNITION_MS,
          },
          {
            label: "黒の手",
            count: workload.blackTurnCount,
            unit: "手",
            durationMsPerUnit: TSUME_REVERSI_SPEED_PER_BLACK_TURN_MS,
          },
        ],
        notes: [
          "黒の手は、白がいちばん長く粘るときに、全部黒にするまでに打つ最も少ない回数。",
        ],
      }),
    ),
    {
      label: "点に入らないもの",
      description: `${formatOperationName("undo")}・${formatOperationName("restart")}・置けないマスを押した回数は点に入らない。`,
    },
  ];
}
