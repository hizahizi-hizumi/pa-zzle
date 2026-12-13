import type { TakuzuLine } from "@/games/takuzu/puzzle/board";


export const runViolationCellClassName = "bg-(--terminal-run)";

export const lineViolationTextClassName = "text-rose-500 dark:text-rose-400";

export const overfilledDigitMarkClassName =
  "left-[22%] right-[22%] top-[92%] h-[5%] bg-rose-600";

export const lineViolationBarClassName = "rounded-full bg-rose-600";

export const lineViolationBarPlacementClassNames = {
  row: {
    start: "top-[25%] bottom-[25%] right-[calc(100%+7px)] w-0.5",
    end: "top-[25%] bottom-[25%] left-[calc(100%+7px)] w-0.5",
  },
  column: {
    start: "left-[25%] right-[25%] bottom-[calc(100%+7px)] h-0.5",
    end: "left-[25%] right-[25%] top-[calc(100%+7px)] h-0.5",
  },
} as const satisfies Record<
  TakuzuLine["axis"],
  Record<"start" | "end", string>
>;
