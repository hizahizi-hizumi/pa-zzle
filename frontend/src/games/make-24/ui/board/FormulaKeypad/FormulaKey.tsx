import type { ReactNode } from "react";

import type { OverlappingTapHandlers } from "@/components/touch-tap";
import { cn } from "@/lib/utils";

type FormulaKeyProps = {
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
      aria-label={label}
      aria-disabled={unavailable || interactionDisabled}
      // 2本の指で続けて打つと、ブラウザが拡大の操作として打ち切ることがあるので、既定の操作を受けない。
      className={cn(
        "relative flex min-w-0 flex-1 select-none items-center justify-center rounded-lg font-sans font-semibold text-[1.5rem] tabular-nums leading-none outline-none transition-[background-color,transform] duration-(--duration-fast) focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-2 motion-reduce:transition-none",
        allowsScroll ? "touch-pan-y" : "touch-none",
        kind === "number" ? "h-14 border border-border bg-card" : "h-12",
        kind === "operator" && "bg-secondary",
        kind === "delete" && "text-muted-foreground",
        unavailable &&
          (kind === "number"
            ? "border-dashed bg-transparent text-transparent"
            : "opacity-40"),
        !unavailable &&
          !interactionDisabled &&
          "active:scale-95 active:bg-accent motion-reduce:active:scale-100",
      )}
      {...tapHandlers}
    >
      {children}
      {cue}
    </button>
  );
}
