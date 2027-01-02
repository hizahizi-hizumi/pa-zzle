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
  TSUME_REVERSI_WRONG_MOVE_PENALTY,
} from "@/games/tsume-reversi/score";

export function getTsumeReversiScoreCriteria({
  speedRule,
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
          "0点を下回らない。はずれの手は、打つ前は全部黒にできたのに、白の打ち返しによってはできなくなった手。同じ盤面で同じ手を打ち直しても1回と数え、白が打ち返す前に戻した手は数えない。",
        ],
      ),
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: TSUME_REVERSI_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        notes: [
          "基準時間は、黒と白が打つ回数と、解き方を決めるまでに頭の中で打ってみる手の多さから、問題ごとに決まる。",
        ],
      }),
    ),
    {
      label: "点に入らないもの",
      description: `${formatOperationName("undo")}・${formatOperationName("restart")}・置けないマスを押した回数は点に入らない。`,
    },
  ];
}
