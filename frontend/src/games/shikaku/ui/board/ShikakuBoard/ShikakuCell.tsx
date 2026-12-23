import type { ReactNode } from "react";

import type { ShikakuCellPosition } from "@/games/shikaku/puzzle/board";
import { cn } from "@/lib/utils";

export type ShikakuCellCover = "uncovered" | "fitting" | "violating";

type ShikakuCellProps = {
  position: ShikakuCellPosition;
  clue: number | null;
  cover: ShikakuCellCover;
  overlay: ReactNode;
};

const clueClassNames = {
  uncovered: "text-(--chocolate-clue)",
  fitting: "text-(--chocolate-foil-clue)",
  violating: "text-(--chocolate-violated-clue)",
} as const satisfies Record<ShikakuCellCover, string>;

export function ShikakuCell({
  position: { row, column },
  clue,
  cover,
  overlay,
}: ShikakuCellProps) {
  const name = `${row + 1}行${column + 1}列`;
  return (
    <span
      role="img"
      aria-label={clue === null ? name : `${name} 数字${clue}`}
      className={cn(
        "relative flex items-center justify-center font-bold text-[length:calc(var(--shikaku-cell-size)*0.5)] tabular-nums leading-none",
        clueClassNames[cover],
      )}
    >
      {clue}
      {overlay}
    </span>
  );
}
