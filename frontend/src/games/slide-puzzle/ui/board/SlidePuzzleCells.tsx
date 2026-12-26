import type { CSSProperties, ReactNode } from "react";

/** マスの縁からタイルまでの間。 */
export const TILE_GAP_PX = 1.5;

type SlidePuzzleCellsProps = {
  children: ReactNode;
};

/** マスを並べる面。端のタイルの縁が面の縁にそろうよう、マスの縁からタイルまでの間だけ外へ広げる。 */
export function SlidePuzzleCells({ children }: SlidePuzzleCellsProps) {
  return (
    <div
      className="@container relative isolate size-full"
      style={{ "--tile-gap": `${TILE_GAP_PX}px` } as CSSProperties}
    >
      <div className="absolute -inset-(--tile-gap)">{children}</div>
    </div>
  );
}
