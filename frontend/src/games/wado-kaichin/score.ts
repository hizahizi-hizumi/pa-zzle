import {
  calculateSpeedScore,
  calculateTimeDeltaMs,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  subtractWithFloor,
  sumPlayScore,
} from "@/games/score";
import type { WadoKaichinSolveWorkload } from "@/games/wado-kaichin/problem/problem";

export const WADO_KAICHIN_SCORE_MAXIMUMS = {
  speed: 80,
  accuracy: 20,
} as const satisfies ScoreMaximums<"speed" | "accuracy">;

/**
 * 熟語かどうかを確かめるために入れた字や押し間違いも混ざり、見比べなかった字と見分けられないので、1字の減点を軽くする。
 * 多く入れた分の遅れは速さにも表れるので、正確さの配点より多くは減らさない。
 */
export const WADO_KAICHIN_MISMATCHED_KANJI_PENALTY = 5;

/** ひらめきは1問に1回で、同じ人でも時間が大きく散る。遅れた1問だけで点が大きく落ちないよう、0点を遠くに置く。 */
export const WADO_KAICHIN_SPEED_ZERO_SCORE_RATIO = 5;

/** 4つの漢字と矢印の向きを読む時間。 */
const INITIAL_RECOGNITION_MS = 5_000;
/**
 * 読みのキーを平均5回押し、候補から1字を選ぶ時間。答えの読みの長さは、ほとんどが1〜2字で差が小さいので、どの問題でも同じにする。
 */
const ENTERING_MS = 6_000;
/**
 * 1字を思い浮かべて4つの漢字に合うかを見るのを2秒とし、答えにたどり着くまでに思い浮かべる字の数を掛けた時間。
 * 字の数は、よく使う熟語の字ほど先に浮かぶとして4つの漢字から順に思い浮かべたときの見積もりで、
 * 順番の最小1つにつき1.3字、2番目1つにつき0.5字、続く字1つにつき0.45字増える。
 */
const THINKING_MS_PER_EARLIEST_RANK = 2_600;
const THINKING_MS_PER_SECOND_RANK = 1_000;
const THINKING_MS_PER_CONTINUATION = 900;

export type WadoKaichinPlayScore = PlayScore<
  keyof typeof WADO_KAICHIN_SCORE_MAXIMUMS
>;

type WadoKaichinPlayScoreInput = {
  elapsedMs: number;
  mismatchedKanjiCount: number;
  workload: WadoKaichinSolveWorkload;
};

export function calculateWadoKaichinSpeedScoreRule({
  earliestRank,
  secondRank,
  fewestContinuationCount,
}: WadoKaichinSolveWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    INITIAL_RECOGNITION_MS +
      ENTERING_MS +
      earliestRank * THINKING_MS_PER_EARLIEST_RANK +
      secondRank * THINKING_MS_PER_SECOND_RANK +
      fewestContinuationCount * THINKING_MS_PER_CONTINUATION,
    WADO_KAICHIN_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateWadoKaichinTimeDeltaMs({
  elapsedMs,
  workload,
}: Omit<WadoKaichinPlayScoreInput, "mismatchedKanjiCount">): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateWadoKaichinSpeedScoreRule(workload),
  );
}

export function calculateWadoKaichinPlayScore({
  elapsedMs,
  mismatchedKanjiCount,
  workload,
}: WadoKaichinPlayScoreInput): WadoKaichinPlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      WADO_KAICHIN_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateWadoKaichinSpeedScoreRule(workload),
    ),
    accuracy: subtractWithFloor(
      WADO_KAICHIN_SCORE_MAXIMUMS.accuracy,
      mismatchedKanjiCount * WADO_KAICHIN_MISMATCHED_KANJI_PENALTY,
    ),
  });
}
