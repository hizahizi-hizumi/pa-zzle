import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type FormulaCaretCueProps = {
  /** 載せた字のどちらの端に出すか。 */
  side: "left" | "right";
  children: ReactNode;
};

/**
 * 縦の線を動かす先の印を置く所。
 * 字にかからないよう縦の線と同じ細さにし、指が下線にもかからないよう、欄の下の縁まで伸ばす。
 */
export function FormulaCaretCue({ side, children }: FormulaCaretCueProps) {
  return (
    <span
      data-formula-caret-cue
      className={cn(
        "pointer-events-none absolute top-[calc(50%-0.62em)] h-[calc(1.42em+0.5rem)] w-[3px] rounded-full",
        side === "left" ? "left-0 -translate-x-1/2" : "right-0 translate-x-1/2",
      )}
    >
      {children}
    </span>
  );
}
