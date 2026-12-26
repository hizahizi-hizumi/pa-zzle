import type { ComponentProps, CSSProperties, ReactNode, Ref } from "react";

import { cn } from "@/lib/utils";

type MinesweeperBoardGridProps = Pick<
  ComponentProps<"div">,
  "role" | "aria-label" | "aria-hidden"
> & {
  columns: number;
  presentation?: "board" | "cover";
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
};

function getBoardGridStyle(columns: number): CSSProperties {
  return {
    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
    // マスの中で解決され、cqwは盤面の幅を指す。
    ["--minesweeper-cell-size" as string]: `calc(100cqw / ${columns})`,
  };
}

export function MinesweeperBoardGrid({
  columns,
  presentation = "board",
  children,
  ref,
  ...props
}: MinesweeperBoardGridProps) {
  return (
    <div
      ref={ref}
      className={cn(
        "grid w-full rounded-lg [container-type:inline-size]",
        presentation === "board"
          ? "relative"
          : "pointer-events-none absolute inset-0",
      )}
      style={getBoardGridStyle(columns)}
      {...props}
    >
      {children}
    </div>
  );
}
