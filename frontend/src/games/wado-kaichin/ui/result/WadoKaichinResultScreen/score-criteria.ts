import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
} from "@/components/game-result-score-criteria";
import type { WadoKaichinResult } from "@/games/wado-kaichin/play/use-wado-kaichin-play";
import {
  WADO_KAICHIN_MISMATCHED_KANJI_PENALTY,
  WADO_KAICHIN_SCORE_MAXIMUMS,
} from "@/games/wado-kaichin/score";
import { WADO_KAICHIN_MISMATCHED_KANJI_LABEL } from "@/games/wado-kaichin/ui/score-vocabulary";

export function getWadoKaichinScoreCriteria({
  speedRule,
}: WadoKaichinResult): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: WADO_KAICHIN_SCORE_MAXIMUMS.speed,
        rule: speedRule,
        notes: [
          "基準時間は、答えの思いつきにくさで決まる。4つの漢字から思い浮かぶ字が多く、よく使う言葉の後に答えが出てくる問題ほど長い。",
        ],
      }),
    ),
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        WADO_KAICHIN_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: WADO_KAICHIN_MISMATCHED_KANJI_LABEL,
            unit: "個",
            points: WADO_KAICHIN_MISMATCHED_KANJI_PENALTY,
          },
        ],
        ["同じ字を入れ直しても、1個と数える。"],
      ),
    ),
  ];
}
