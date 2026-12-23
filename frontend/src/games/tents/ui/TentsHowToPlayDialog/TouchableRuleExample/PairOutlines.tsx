import type { TentsPair } from "@/games/tents/puzzle/rules";
import { CellAreaBox } from "@/games/tents/ui/TentsHowToPlayDialog/CellAreaBox";

type PairOutlinesProps = {
  size: number;
  pairs: readonly TentsPair[];
};

/** どの木とテントが組かを、組ごとに囲んで示す。 */
export function PairOutlines({ size, pairs }: PairOutlinesProps) {
  return pairs.map(({ treeIndex, tentIndex }) => (
    <CellAreaBox
      key={treeIndex}
      size={size}
      cellIndices={[treeIndex, tentIndex]}
      lineNumbers="hidden"
    >
      <span
        data-pair={`${treeIndex}-${tentIndex}`}
        className="absolute inset-[3px] rounded-lg border-2 border-(--camp-number)"
      />
    </CellAreaBox>
  ));
}
