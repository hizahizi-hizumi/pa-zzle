import type { TentsLineView } from "@/games/tents/session/session";
import { getTentsLineAccessibleName } from "@/games/tents/ui/board/accessible-name";
import { lineStateTimingClassName } from "@/games/tents/ui/board/state-mark-timing";
import { cn } from "@/lib/utils";

type TentsLineNumberProps = {
  axis: "row" | "column";
  line: number;
  view: TentsLineView;
};

export function TentsLineNumber({ axis, line, view }: TentsLineNumberProps) {
  // 0 は最初からちょうどなので、薄くするのは 1 以上の数字だけ。
  const exact = view.tentCount > 0 && view.state === "exact";
  const position =
    axis === "row"
      ? { gridRow: line + 2, gridColumn: 1 }
      : { gridRow: 1, gridColumn: line + 2 };

  return (
    <span
      role="img"
      aria-label={getTentsLineAccessibleName(axis, line, view)}
      data-violated={view.state === "over" || undefined}
      data-exact={exact || undefined}
      className={cn(
        "flex select-none items-center justify-center font-bold font-sans text-(--camp-number) text-[calc(var(--tents-cell-size)*0.54)] leading-none",
        lineStateTimingClassName,
      )}
      style={position}
    >
      {view.tentCount}
    </span>
  );
}
