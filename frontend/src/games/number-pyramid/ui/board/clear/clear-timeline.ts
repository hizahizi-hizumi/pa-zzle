import { getNumberPyramidFillDurationMs } from "@/games/number-pyramid/ui/board/sum-fill-animation";

/** 最後の数が収まったのを見届けてから、光を出す。 */
const CLEAR_START_PAUSE_MS = 140;
const CLEAR_FIRST_CLIMB_MS = 210;
/** 光が1か所へ集まるにつれて速くなるよう、段を上がるごとに時間を縮める割合。 */
const CLEAR_CLIMB_SHORTENING = 0.84;

export type NumberPyramidClearClimb = {
  /** 光が着く段。 */
  row: number;
  startMs: number;
  durationMs: number;
};

export type NumberPyramidClearTimeline = {
  climbs: readonly NumberPyramidClearClimb[];
  /** いちばん上のマスに、全部の光が集まる時刻。 */
  gatheredMs: number;
};

/** `fillsSums` は、最後の操作で足し算の数が埋まったか。埋まり終えるまで待つ。 */
export function getNumberPyramidClearTimeline(
  baseSize: number,
  fillsSums: boolean,
): NumberPyramidClearTimeline {
  let atMs =
    CLEAR_START_PAUSE_MS +
    (fillsSums ? getNumberPyramidFillDurationMs(baseSize) : 0);
  const climbs = Array.from({ length: baseSize - 1 }, (_, index) => {
    const durationMs = Math.round(
      CLEAR_FIRST_CLIMB_MS * CLEAR_CLIMB_SHORTENING ** index,
    );
    const climb = { row: index + 1, startMs: atMs, durationMs };
    atMs += durationMs;
    return climb;
  });
  return { climbs, gatheredMs: atMs };
}
