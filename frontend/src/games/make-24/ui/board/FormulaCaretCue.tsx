import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type FormulaCaretCueProps = {
  /** 載せた字のどちらの端を囲むか。 */
  side: "left" | "right";
  children: ReactNode;
};

/** 入力位置を動かす所の印の枠。真ん中を押すと、いちばん近い入力位置がその端になる。 */
export function FormulaCaretCue({ side, children }: FormulaCaretCueProps) {
  return (
    <span
      data-formula-caret-cue
      className={cn(
        "pointer-events-none absolute top-1/2 h-[1.4em] w-9 -translate-y-1/2 rounded-md",
        side === "left" ? "left-0 -translate-x-1/2" : "right-0 translate-x-1/2",
      )}
    >
      {children}
    </span>
  );
}
