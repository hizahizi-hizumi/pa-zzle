import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type FormulaCaretCueProps = {
  /** 載せた字のどちらの端に出すか。 */
  side: "left" | "right";
  /** その端からの隔たり。 */
  offsetEm: number;
  children: ReactNode;
};

/**
 * 縦の線を動かす先の印を置く所。
 * 指が下の段の答えや下線を隠さないよう、上下を返して、指を式の上から差す。
 */
export function FormulaCaretCue({
  side,
  offsetEm,
  children,
}: FormulaCaretCueProps) {
  return (
    <span
      data-formula-caret-cue
      className={cn(
        "pointer-events-none absolute bottom-[calc(50%-0.62em)] h-[1.24em] -scale-y-100 w-[3px] rounded-full",
        side === "left" ? "-translate-x-1/2" : "translate-x-1/2",
      )}
      style={{ [side]: `${-offsetEm}em` }}
    >
      {children}
    </span>
  );
}
