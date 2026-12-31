import { violationMarkDelayClassNames } from "@/games/violation-mark-timing";

const visibilityClassName = "opacity-0 group-data-violated:opacity-100";

/**
 * 遊び方の例は、印と判定の言葉を同じ描画で替えるため、待つ時間を印ではなく判定の側で数え、`immediate` を使う。
 */
export const violationMarkClassNames = {
  delayed: `${visibilityClassName} transition-opacity ${violationMarkDelayClassNames.group}`,
  immediate: visibilityClassName,
} as const;

export const violationDigitDelayClassName = `transition-colors ${violationMarkDelayClassNames.group}`;
