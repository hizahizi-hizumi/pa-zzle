import {
  getTentsCellPosition,
  type TentsBoard,
} from "@/games/tents/puzzle/board";
import type { TentsPair } from "@/games/tents/puzzle/rules";

type TentsPairPanelsProps = {
  size: TentsBoard["size"];
  pairs: readonly TentsPair[];
  completed: boolean;
};

/** 組の木とテントの下に、ひと続きの明るい面を敷いて、どれとどれが組かを見せる。 */
export function TentsPairPanels({
  size,
  pairs,
  completed,
}: TentsPairPanelsProps) {
  return pairs.map(({ treeIndex, tentIndex }) => {
    const tree = getTentsCellPosition(size, treeIndex);
    const tent = getTentsCellPosition(size, tentIndex);
    const rowSpan = Math.abs(tree.row - tent.row) + 1;
    const columnSpan = Math.abs(tree.column - tent.column) + 1;
    return (
      <span
        key={treeIndex}
        aria-hidden="true"
        data-pair={`${treeIndex}-${tentIndex}`}
        data-clear={completed ? "appear" : undefined}
        className="pointer-events-none m-[calc(var(--spacing-play-pieces)/2)] bg-play-touch"
        style={{
          gridRow: `${Math.min(tree.row, tent.row) + 2} / span ${rowSpan}`,
          gridColumn: `${Math.min(tree.column, tent.column) + 2} / span ${columnSpan}`,
        }}
      />
    );
  });
}
