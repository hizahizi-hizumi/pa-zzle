import { playPartStyles } from "@/components/play-part-styles";
import { NANPURE_BLOCK_SIZE } from "@/games/nanpure/puzzle/board";
import {
  clearedAwayClassName,
  clearedAwayProps,
} from "@/games/nanpure/ui/board/clear-animation";
import { cn } from "@/lib/utils";

type NanpureBoardLinesProps = {
  /** 描く盤面が、9×9の盤面のどの行と列から始まるか。 */
  firstRow?: number;
  firstColumn?: number;
  rowCount: number;
  columnCount: number;
};

type NanpureBoardLine = {
  direction: "horizontal" | "vertical";
  /** 描く盤面の中で、線のすぐ手前にある行か列。 */
  offset: number;
  betweenBlocks: boolean;
};

const lineClassNames = {
  horizontal: {
    cell: "border-b-(length:--border-width-play-rule)",
    block: "border-b-(length:--border-width-play-rule-strong)",
  },
  vertical: {
    cell: "border-r-(length:--border-width-play-rule)",
    block: "border-r-(length:--border-width-play-rule-strong)",
  },
} as const;

function listLines(
  direction: NanpureBoardLine["direction"],
  first: number,
  count: number,
): NanpureBoardLine[] {
  return Array.from({ length: count - 1 }, (_, offset) => ({
    direction,
    offset,
    betweenBlocks:
      (first + offset) % NANPURE_BLOCK_SIZE === NANPURE_BLOCK_SIZE - 1,
  }));
}

/** マスを並べたグリッドの中で、マスの後に置く。 */
export function NanpureBoardLines({
  firstRow = 0,
  firstColumn = 0,
  rowCount,
  columnCount,
}: NanpureBoardLinesProps) {
  const lines = [
    ...listLines("horizontal", firstRow, rowCount),
    ...listLines("vertical", firstColumn, columnCount),
  ];
  // ブロックの線が細い線に切られないよう、後に重ねる。
  const orderedLines = [
    ...lines.filter(({ betweenBlocks }) => !betweenBlocks),
    ...lines.filter(({ betweenBlocks }) => betweenBlocks),
  ];

  return orderedLines.map(({ direction, offset, betweenBlocks }) => (
    <span
      key={`${direction}:${offset}`}
      aria-hidden="true"
      {...(!betweenBlocks && clearedAwayProps)}
      // マスごとの border では、色の違う線が角で斜めに合わさり、端数の位置の丸めもマスごとに変わるので、盤面の端から端まで1本で引く。
      className={cn(
        "pointer-events-none absolute inset-0",
        betweenBlocks ? playPartStyles.strongRule : playPartStyles.rule,
        lineClassNames[direction][betweenBlocks ? "block" : "cell"],
        !betweenBlocks && clearedAwayClassName,
      )}
      style={{
        [direction === "horizontal" ? "gridRow" : "gridColumn"]:
          `${offset + 1} / span 1`,
      }}
    />
  ));
}
