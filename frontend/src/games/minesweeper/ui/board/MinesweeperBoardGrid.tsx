import type { ComponentProps, CSSProperties, ReactNode, Ref } from "react";

import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { cn } from "@/lib/utils";

type MinesweeperBoardGridProps = Pick<
  ComponentProps<"div">,
  "role" | "aria-label" | "aria-hidden"
> & {
  columns: number;
  presentation?: "board" | "cover";
  spotlightArea?: boolean;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
};

const BOARD_GRID_CLASS_NAME =
  "grid w-full gap-[4px] p-[8px] [container-type:inline-size]";

// 盤面とマスの大きさを計算するため、BOARD_GRID_CLASS_NAMEのgapとpaddingに合わせる。
const BOARD_GAP_PX = 4;
const BOARD_PADDING_PX = 8;

export function getMinesweeperBoardNonCellLengthPx(cellCount: number): number {
  return (cellCount - 1) * BOARD_GAP_PX + 2 * BOARD_PADDING_PX;
}

function getBoardGridStyle(columns: number): CSSProperties {
  const gapsPx = (columns - 1) * BOARD_GAP_PX;
  return {
    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
    // マスの中で解決され、cqwは盤面のpaddingを除いた幅を指す。
    ["--minesweeper-cell-size" as string]: `calc((100cqw - ${gapsPx}px) / ${columns})`,
  };
}

const BOARD_SURFACE_CLASS_NAME =
  "rounded-[6px] bg-[#a7b2c0] shadow-[0_2px_0_#8796a8,0_8px_16px_#52657b1f,inset_0_1px_0_#f7f9fc,inset_0_-1px_0_#909fb24d] dark:bg-[#2d3a4c] dark:shadow-[0_2px_0_#172333,0_8px_16px_#04091566,inset_0_1px_0_#7b8da34a,inset_0_-1px_0_#10192680]";

export function MinesweeperBoardGrid({
  columns,
  presentation = "board",
  spotlightArea = false,
  children,
  ref,
  ...props
}: MinesweeperBoardGridProps) {
  return (
    <div
      ref={ref}
      className={cn(
        BOARD_GRID_CLASS_NAME,
        presentation === "board"
          ? BOARD_SURFACE_CLASS_NAME
          : "pointer-events-none absolute inset-0",
      )}
      style={getBoardGridStyle(columns)}
      {...(spotlightArea && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      {...props}
    >
      {children}
    </div>
  );
}
