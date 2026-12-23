import type { ReactNode } from "react";

import type { OverlappingTapHandlers } from "@/components/touch-tap";
import { cn } from "@/lib/utils";

type FormulaKeyProps = {
  label: string;
  kind: "number" | "operator" | "delete";
  unavailable?: boolean;
  tapHandlers: OverlappingTapHandlers;
  children: ReactNode;
};

export function FormulaKey({
  label,
  kind,
  unavailable = false,
  tapHandlers,
  children,
}: FormulaKeyProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={unavailable}
      // 2本の指で続けて打つと、ブラウザが拡大の操作として打ち切ることがあるので、既定の操作を受けない。
      className={cn(
        "flex min-w-0 flex-1 touch-none select-none items-center justify-center rounded-lg font-sans font-semibold text-[1.5rem] tabular-nums leading-none outline-none transition-[background-color,transform] duration-(--duration-fast) focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-2 motion-reduce:transition-none",
        kind === "number" ? "h-14 border border-border bg-card" : "h-12",
        kind === "operator" && "bg-secondary",
        kind === "delete" && "text-muted-foreground",
        unavailable
          ? kind === "number"
            ? "border-dashed bg-transparent text-transparent"
            : "opacity-40"
          : "active:scale-95 active:bg-accent motion-reduce:active:scale-100",
      )}
      {...tapHandlers}
    >
      {children}
    </button>
  );
}
