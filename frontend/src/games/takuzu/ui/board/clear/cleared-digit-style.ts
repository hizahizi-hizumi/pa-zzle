import type { CSSProperties } from "react";

import { CLEAR_WAVE_STAGGER_MS } from "@/games/takuzu/ui/board/clear/clear-wave-timing";

/** 解き終えると、最初からある数字も、光の帯が通った列から入れた数字と同じ色に替え、結果へ移るまで残す。 */
export const clearedGivenDigitClassName =
  "group-data-cleared/clear:text-play-own group-data-cleared/clear:delay-(--takuzu-cleared-digit-delay) group-data-cleared/clear:duration-(--duration-slow) motion-reduce:group-data-cleared/clear:delay-0";

export function getClearedDigitDelayStyle(column: number): CSSProperties {
  return {
    "--takuzu-cleared-digit-delay": `${(column + 1) * CLEAR_WAVE_STAGGER_MS}ms`,
  } as CSSProperties;
}
