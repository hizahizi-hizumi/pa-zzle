import {
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
  TutorialSpotlight,
} from "@/components/TutorialSpotlight";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import { packingPuzzleTutorialBoard } from "@/games/packing-puzzle/tutorial/tutorial";
import {
  type BoardLayout,
  getFrameFloorRect,
} from "@/games/packing-puzzle/ui/board/board-geometry";

type CellSpotlightProps = {
  layout: BoardLayout;
  cells: readonly PackingPuzzleCell[];
};

/** 枠の底のほかの所を薄めて、`cells` を浮かび上がらせる。塗るのは共通の覆い。 */
export function CellSpotlight({ layout, cells }: CellSpotlightProps) {
  const { cellPx } = layout.frame;
  const { x, y, width, height } = getFrameFloorRect(
    layout,
    packingPuzzleTutorialBoard.frame,
  );
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute"
      style={{ left: x, top: y, width, height }}
    >
      {/* 枠の右下の縁の外に出る光まで覆う。 */}
      <span
        {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
        className="absolute -inset-0.5"
      />
      {cells.map(({ row, column }) => (
        <span
          key={`${row},${column}`}
          className="absolute"
          style={{
            left: column * cellPx,
            top: row * cellPx,
            width: cellPx,
            height: cellPx,
          }}
        >
          {/* 隣り合うマスを抜く穴の継ぎ目に、覆いが細く残らないよう重ねる。 */}
          <TutorialSpotlight active className="-inset-px" />
        </span>
      ))}
    </span>
  );
}
