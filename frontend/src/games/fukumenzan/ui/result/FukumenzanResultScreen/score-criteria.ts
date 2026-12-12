import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
} from "@/components/game-result-score-criteria";
import type { FukumenzanResult } from "@/games/fukumenzan/play/use-fukumenzan-play";
import { FUKUMENZAN_SCORE_MAXIMUMS } from "@/games/fukumenzan/score";

/** 場合分けの回数は、この問題の作業の量に持つ回数で言い、場合分けの無い問題では言わない。 */
function describeBaseTime({
  splitCount,
}: FukumenzanResult["workload"]): string {
  const base =
    "基準時間は、この問題の文字の種類と、式に書かれた文字の数で決まる。";
  return splitCount === 0
    ? base
    : `${base}数字を仮に置いて確かめる${splitCount}回分の時間も加わる。`;
}

/** 内訳に並ぶ操作の回数は、どれも減点しないと名指しで言い切る。 */
export function getFukumenzanScoreCriteria(
  result: FukumenzanResult,
): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: FUKUMENZAN_SCORE_MAXIMUMS.speed,
        rule: result.speedRule,
        notes: [
          describeBaseTime(result.workload),
          `${formatOperationName("undo")}・${formatOperationName("restart")}・札の入れ直し・候補の書き消しでは減点しない。`,
        ],
      }),
    ),
  ];
}
