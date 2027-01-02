import type { PegSolitaireWorkload } from "@/games/peg-solitaire/problem/workload";
import type { PegSolitaireSessionResult } from "@/games/peg-solitaire/session/session";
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

export const PEG_SOLITAIRE_SCORE_MAXIMUMS = {
  stability: 70,
  speed: 30,
} as const satisfies ScoreMaximums<"stability" | "speed">;

// 導入調査の模型では、1回読み違えて行き詰まると、レベル5で中央値7手、多いと9手を取り消す。速く解けば、8手でも good に残る値にする。
export const PEG_SOLITAIRE_RETRACTED_JUMP_PENALTY = 2.5;

export const PEG_SOLITAIRE_SPEED_INITIAL_RECOGNITION_MS = 20_000;
/** 跳ばす操作と、次に跳ばすペグを探す時間。間違いになる所の無い問題でも、読む時間が0にならないようにする。 */
export const PEG_SOLITAIRE_SPEED_PER_JUMP_MS = 5_000;
export const PEG_SOLITAIRE_SPEED_PER_READ_POSITION_MS = 3_000;
/** 考える並びがこの数を超えた分は、`PEG_SOLITAIRE_SPEED_PER_EXTRA_READ_POSITION_MS` で足す。似た並びをまとめて見捨てるので、時間は並びの数ほどには延びないとみなす。 */
export const PEG_SOLITAIRE_SPEED_READ_POSITION_LIMIT = 80;
export const PEG_SOLITAIRE_SPEED_PER_EXTRA_READ_POSITION_MS = 500;
export const PEG_SOLITAIRE_SPEED_ZERO_SCORE_RATIO = 3;

export type PegSolitairePlayScore = PlayScore<
  keyof typeof PEG_SOLITAIRE_SCORE_MAXIMUMS
>;

type PegSolitairePlayScoreInput = Pick<
  PegSolitaireSessionResult,
  "elapsedMs" | "retractedJumpCount"
> & {
  workload: PegSolitaireWorkload;
};

/** 1手跳ぶごとにペグが1つ減るので、最後の1つになるまでに跳ぶ回数は、どう解いても同じになる。 */
export function countPegSolitaireRequiredJumps({
  pegCount,
}: PegSolitaireWorkload): number {
  return pegCount - 1;
}

export function splitPegSolitaireReadPositions({
  readPositionCount,
}: PegSolitaireWorkload): { countWithinLimit: number; extraCount: number } {
  const countWithinLimit = Math.min(
    readPositionCount,
    PEG_SOLITAIRE_SPEED_READ_POSITION_LIMIT,
  );
  return {
    countWithinLimit,
    extraCount: readPositionCount - countWithinLimit,
  };
}

export function calculatePegSolitaireSpeedScoreRule(
  workload: PegSolitaireWorkload,
): SpeedScoreRule {
  const { countWithinLimit, extraCount } =
    splitPegSolitaireReadPositions(workload);
  return createSpeedScoreRule(
    PEG_SOLITAIRE_SPEED_INITIAL_RECOGNITION_MS +
      countPegSolitaireRequiredJumps(workload) *
        PEG_SOLITAIRE_SPEED_PER_JUMP_MS +
      countWithinLimit * PEG_SOLITAIRE_SPEED_PER_READ_POSITION_MS +
      extraCount * PEG_SOLITAIRE_SPEED_PER_EXTRA_READ_POSITION_MS,
    PEG_SOLITAIRE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculatePegSolitaireTimeDeltaMs({
  elapsedMs,
  workload,
}: Pick<PegSolitairePlayScoreInput, "elapsedMs" | "workload">): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculatePegSolitaireSpeedScoreRule(workload),
  );
}

export function calculatePegSolitairePlayScore({
  elapsedMs,
  retractedJumpCount,
  workload,
}: PegSolitairePlayScoreInput): PegSolitairePlayScore {
  return sumPlayScore({
    stability: Math.round(
      subtractWithFloor(
        PEG_SOLITAIRE_SCORE_MAXIMUMS.stability,
        retractedJumpCount * PEG_SOLITAIRE_RETRACTED_JUMP_PENALTY,
      ),
    ),
    speed: calculateSpeedScore(
      PEG_SOLITAIRE_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculatePegSolitaireSpeedScoreRule(workload),
    ),
  });
}
