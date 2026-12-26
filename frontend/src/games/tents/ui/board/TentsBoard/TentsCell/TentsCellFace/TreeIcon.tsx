import { campIconViewBox } from "@/games/tents/ui/board/TentsBoard/camp-icon-geometry";
import {
  TreeShape,
  type TreeTone,
} from "@/games/tents/ui/board/TentsBoard/TreeShape";

type TreeIconProps = {
  tone: Exclude<TreeTone, "lit">;
};

export function TreeIcon({ tone }: TreeIconProps) {
  return (
    <svg
      viewBox={campIconViewBox}
      aria-hidden="true"
      className="size-full overflow-visible"
    >
      <TreeShape tone={tone} />
    </svg>
  );
}
