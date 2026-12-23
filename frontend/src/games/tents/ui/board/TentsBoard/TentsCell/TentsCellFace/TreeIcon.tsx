import { TreeShape, type TreeTone } from "@/games/tents/ui/board/TreeShape";

type TreeIconProps = {
  tone: TreeTone;
};

export function TreeIcon({ tone }: TreeIconProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="size-full overflow-visible"
    >
      <TreeShape tone={tone} />
    </svg>
  );
}
