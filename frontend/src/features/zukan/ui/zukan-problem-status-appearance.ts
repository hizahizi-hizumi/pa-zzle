import { getGameResultStyle } from "@/components/game-result-style";
import type { ZukanProblemStatus } from "@/features/zukan/zukan-collection";

export const zukanProblemStatusOrder = [
  "perfect",
  "great",
  "good",
  "clear",
  "attempted",
  "untouched",
] as const satisfies readonly ZukanProblemStatus[];

export const zukanProblemStatusLabels: Record<ZukanProblemStatus, string> = {
  perfect: "perfect",
  great: "great",
  good: "good",
  clear: "clear",
  attempted: "挑戦中",
  untouched: "未挑戦",
};

const zukanProblemStatusColorClassNames: Record<ZukanProblemStatus, string> = {
  perfect: getGameResultStyle("perfect").fillColorClassName,
  great: getGameResultStyle("great").fillColorClassName,
  good: getGameResultStyle("good").fillColorClassName,
  clear: getGameResultStyle("clear").fillColorClassName,
  attempted: "text-[#cdd3d7] dark:text-[oklch(0.36_0_0)]",
  untouched: "text-sheet-board dark:text-[oklch(0.23_0_0)]",
};

export function getZukanProblemStatusColorClassName(
  status: ZukanProblemStatus,
): string {
  return zukanProblemStatusColorClassNames[status];
}
