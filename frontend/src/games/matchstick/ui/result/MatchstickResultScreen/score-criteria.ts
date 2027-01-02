import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { MatchstickResult } from "@/games/matchstick/play/use-matchstick-play";
import {
  MATCHSTICK_MISSED_PLACEMENT_PENALTY,
  MATCHSTICK_SCORE_MAXIMUMS,
} from "@/games/matchstick/score";

export function getMatchstickScoreCriteria({
  speedRule,
  workload: { moveLimit },
}: MatchstickResult): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        MATCHSTICK_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: "ミス",
            unit: "回",
            points: MATCHSTICK_MISSED_PLACEMENT_PENALTY,
          },
        ],
        [
          `ミスは、${moveLimit}本${moveLimit === 1 ? "を" : "とも"}動かしたのに、正しい式にならなかった回数。${formatOperationName("restart")}の前のミスも数える。`,
        ],
      ),
    ),
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: MATCHSTICK_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        // 答えの候補になる式の数は、遊ぶ人が盤面から数えられない。
        notes: [
          "基準時間は、動かす棒の本数と、この問題の答えの候補になる式の多さで決まる。",
        ],
      }),
    ),
  ];
}
