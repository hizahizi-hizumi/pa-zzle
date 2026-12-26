import type { ReactNode } from "react";

import { playPartStyles } from "@/components/play-part-styles";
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

/** 用紙の答えの段に置く、目標の「= 24」。どの状態でも、「24」の位置を変えない。 */
export function FormulaTarget({
  status,
  value,
  reachedOffset,
}: FormulaTargetProps) {
  return (
    <div
      className={cn(
        "flex h-0 items-center justify-end gap-[0.24em]",
        playPartStyles.given,
        "font-medium",
      )}
    >
      {value}
      <span
        aria-hidden="true"
        data-formula-target={status}
        className={cn(
          "flex shrink-0 origin-right gap-[0.2em] transition-[color,translate,scale] duration-450 ease-celebrate motion-reduce:transition-colors",
          status === "reached"
            ? // ボタンが消えてから大きくする。
              "scale-133 text-play-own delay-(--duration-fast) motion-reduce:delay-0"
            : make24ToneClassNames.unreachedTarget,
        )}
        style={status === "reached" ? { translate: reachedOffset } : undefined}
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
    </div>
  );
}
