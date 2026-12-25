import type { ReactNode } from "react";

import type { OverlappingTapHandlers } from "@/components/touch-tap";
import { make24ToneClassNames } from "@/games/make-24/ui/make-24-tone";
import { cn } from "@/lib/utils";

type FormulaKeyProps = {
  keyId: string;
  label: string;
  kind: "number" | "operator" | "delete";
  /** 今の式では使えないことを、見た目でも示す。 */
  unavailable?: boolean;
  /** 盤面が操作を受けないこと。クリアの間に見え方を変えないよう、見た目では示さない。 */
  interactionDisabled: boolean;
  /** 遊び方の例で、指のスクロールをボタンの上からも始められるようにする。 */
  allowsScroll?: boolean;
  /** ボタンに重ねる、チュートリアルと遊び方の印。 */
  cue?: ReactNode;
  tapHandlers: OverlappingTapHandlers;
  children: ReactNode;
};

export function FormulaKey({
  keyId,
  label,
  kind,
  unavailable = false,
  interactionDisabled,
  allowsScroll = false,
  cue,
  tapHandlers,
  children,
}: FormulaKeyProps) {
  return (
    <button
      type="button"
      data-formula-key={keyId}
      aria-label={label}
      aria-disabled={unavailable || interactionDisabled}
      // 2本の指で続けて打つと、ブラウザが拡大の操作として打ち切ることがあるので、既定の操作を受けない。
      className={cn(
        "relative flex min-w-0 flex-1 select-none items-center justify-center tabular-nums leading-none outline-none transition-[background-color,transform] duration-(--duration-fast) focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:-outline-offset-2 motion-reduce:transition-none",
        allowsScroll ? "touch-pan-y" : "touch-none",
        kind === "number"
          ? cn(
              "h-17 rounded-[14px] font-bold text-[1.875rem]",
              make24ToneClassNames.numberKey,
            )
          : cn(
              "h-14 rounded-[14px] font-semibold text-[1.75rem]",
              make24ToneClassNames.operatorKey,
            ),
        kind === "delete" && make24ToneClassNames.deleteKey,
        unavailable &&
          (kind === "number"
            ? make24ToneClassNames.usedNumberKey
            : "opacity-40"),
        !unavailable &&
          !interactionDisabled &&
          "active:scale-95 active:bg-foreground/10 motion-reduce:active:scale-100",
      )}
      {...tapHandlers}
    >
      {children}
      {cue}
    </button>
  );
}
