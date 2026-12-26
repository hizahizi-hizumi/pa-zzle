import type { ReactNode } from "react";

import { MAKE_24_TARGET } from "@/games/make-24/puzzle/rules";
import { make24ToneClassNames } from "@/games/make-24/ui/make-24-tone";
import { cn } from "@/lib/utils";

type FormulaTargetProps = {
  /** `missed` は、24以外になったか、答えが出ない式。 */
  status: "aimed" | "missed" | "reached";
  /** 24以外になった式の値。 */
  value: ReactNode;
  /** 24ができたときに、「= 24」を左へ寄せる長さ。 */
  reachedOffset: string;
};

/** 式の下の段に置く、目標の「= 24」。どの状態でも、「24」の位置を変えない。 */
export function FormulaTarget({
  status,
  value,
  reachedOffset,
}: FormulaTargetProps) {
  return (
    <div className="flex h-[1.2em] items-center justify-end gap-[0.24em]">
      {value}
      <span
        aria-hidden="true"
        data-formula-target={status}
        className={cn(
          "flex shrink-0 origin-[100%_30%] gap-[0.2em] transition-[color,translate,scale] duration-450 ease-celebrate motion-reduce:transition-colors",
          status === "reached"
            ? // ボタンが消えてから大きくし、数のボタンの面と重ねない。
              "scale-133 text-[#2f6fed] delay-(--duration-fast) motion-reduce:delay-0"
            : make24ToneClassNames.unreachedTarget,
        )}
        style={status === "reached" ? { translate: reachedOffset } : undefined}
      >
        <span className="relative">
          =
          {status === "missed" && (
            // 書体の「≠」は「=」と幅も形も違うので、「=」に線を重ねて、等号の位置を変えない。
            <span className="absolute top-1/2 left-1/2 h-[0.76em] w-[0.115em] -translate-x-1/2 -translate-y-[45%] rotate-[22deg] bg-current" />
          )}
        </span>
        <span>{MAKE_24_TARGET}</span>
      </span>
    </div>
  );
}
