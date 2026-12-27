import type { CSSProperties } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { TentsLineView } from "@/games/tents/session/session";
import { getTentsLineAccessibleName } from "@/games/tents/ui/board/accessible-name";
import {
  getTentsLineNumberLayout,
  getTentsRowNumberLeft,
} from "@/games/tents/ui/board/board-geometry";
import {
  completedLineStateClassName,
  lineStateTimingClassName,
  violationMarkTimingClassName,
} from "@/games/tents/ui/board/state-mark-timing";
import { cn } from "@/lib/utils";

function toCellLength(cells: number): string {
  return `calc(var(--tents-cell-size) * ${cells})`;
}

/** チュートリアルでの見せ方。`focused` は注目させる数字、`dimmed` は今は見なくてよい数字、`none` は注目させる所が無いとき。 */
export type TentsLineAttention = "none" | "focused" | "dimmed";

type TentsLineNumberProps = {
  size: number;
  axis: "row" | "column";
  line: number;
  view: TentsLineView;
  completed: boolean;
  attention: TentsLineAttention;
};

function getPositionStyle({
  size,
  axis,
  line,
}: Pick<TentsLineNumberProps, "size" | "axis" | "line">): CSSProperties {
  if (axis === "column") {
    const { columnGap } = getTentsLineNumberLayout(size);
    return {
      gridRow: 1,
      gridColumn: line + 2,
      paddingBottom: toCellLength(columnGap),
    };
  }
  return {
    gridRow: line + 2,
    gridColumn: 1,
    marginLeft: toCellLength(getTentsRowNumberLeft(size)),
  };
}

export function TentsLineNumber({
  size,
  axis,
  line,
  view,
  completed,
  attention,
}: TentsLineNumberProps) {
  // 0 は最初からちょうどなので、解いている間に薄くするのは 1 以上の数字だけ。
  // 注目させる所があるときは、注目しない数字だけを薄くする。そろった薄さも残すと、どちらの薄さか見分けられない。
  const exact =
    view.state === "exact" &&
    (completed || (view.tentCount > 0 && attention === "none"));

  return (
    <span
      role="img"
      aria-label={getTentsLineAccessibleName(axis, line, view)}
      data-violated={view.state === "over" || undefined}
      data-exact={exact || undefined}
      data-dimmed={attention === "dimmed" || undefined}
      className={cn(
        "group relative isolate flex select-none items-center justify-center leading-none",
        playPartStyles.given,
        completed ? completedLineStateClassName : lineStateTimingClassName,
        attention === "dimmed" && "opacity-40",
      )}
      style={{
        ...getPositionStyle({ size, axis, line }),
        fontSize: toCellLength(getTentsLineNumberLayout(size).size),
      }}
    >
      <span className="relative">
        <span
          className={cn(
            // 盤の線と1行目のテントにかからない大きさにする。
            "absolute top-[47%] left-1/2 -z-1 size-[1.05em] -translate-1/2 rounded-full bg-play-wrong",
            violationMarkTimingClassName,
          )}
        />
        {view.tentCount}
      </span>
    </span>
  );
}
