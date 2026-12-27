import type { ReactNode } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { MAKE_24_TARGET } from "@/games/make-24/puzzle/rules";
import { UNREACHED_TARGET_COLOR } from "@/games/make-24/ui/make-24-tone";
import { cn } from "@/lib/utils";

type FormulaTargetProps = {
  /** `missed` は、24以外になったか、答えが出ない式。 */
  status: "aimed" | "missed" | "reached";
  /** 24以外になった式の値。 */
  value: ReactNode;
};

/** 式の下に置く、目標の「= 24」。どの状態でも、「24」の位置を変えない。 */
export function FormulaTarget({ status, value }: FormulaTargetProps) {
  return (
    <div
      className={cn(
        "flex h-0 items-center justify-center",
        playPartStyles.given,
        "font-medium",
      )}
    >
      <span className="relative flex shrink-0 items-center">
        {value && (
          <span className="absolute right-full pr-[0.24em]">{value}</span>
        )}
        <span
          aria-hidden="true"
          data-formula-target={status}
          className={cn(
            "flex gap-[0.2em] transition-colors duration-450 ease-celebrate",
            // 式を真ん中へ動かし始めてから、できた印の色にする。
            status === "reached" &&
              "text-play-own delay-(--duration-fast) motion-reduce:delay-0",
          )}
          style={
            status === "reached" ? undefined : { color: UNREACHED_TARGET_COLOR }
          }
        >
          <span
            className={cn("relative", status === "missed" && "text-play-given")}
          >
            =
            {status === "missed" && (
              // 書体の「≠」は「=」と幅も形も違うので、「=」に線を重ねて、等号の位置を変えない。
              <span className="absolute top-[calc(50%+0.03em)] left-1/2 h-[0.712em] w-[0.07em] -translate-x-1/2 -translate-y-1/2 rotate-[22deg] bg-current" />
            )}
          </span>
          <span>{MAKE_24_TARGET}</span>
        </span>
      </span>
    </div>
  );
}
