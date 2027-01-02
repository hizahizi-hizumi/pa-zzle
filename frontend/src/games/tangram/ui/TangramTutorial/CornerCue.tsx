import { TutorialCue } from "@/components/TutorialCue";
import {
  type TangramPoint,
  toDecimalPoint,
} from "@/games/tangram/puzzle/geometry";
import { tangramTutorialBoard } from "@/games/tangram/tutorial/tutorial";
import {
  type BoardLayout,
  toBoardPoint,
} from "@/games/tangram/ui/board/board-geometry";

type CornerCueProps = {
  layout: BoardLayout;
  corner: TangramPoint;
  recallId: number | null;
};

const MARK_SIZE_PX = 40;
/** 角の先を縁に残したまま、影の中を多く囲むよう、印の真ん中を角の先から影の中へずらす長さ。 */
const INWARD_SHIFT_PX = 12;

/** 入るピースを選ばせる、影の角を囲む。置く形は見せない。 */
export function CornerCue({ layout, corner, recallId }: CornerCueProps) {
  const tip = toBoardPoint(layout, toDecimalPoint(corner));
  const { outline } = tangramTutorialBoard;
  const index = outline.indexOf(corner);
  const inward = [
    outline.at(index - 1)!,
    outline[(index + 1) % outline.length]!,
  ]
    .map((neighbor) => toBoardPoint(layout, toDecimalPoint(neighbor)))
    .map(({ x, y }) => {
      const length = Math.hypot(x - tip.x, y - tip.y);
      return { x: (x - tip.x) / length, y: (y - tip.y) / length };
    })
    .reduce((sum, { x, y }) => ({ x: sum.x + x, y: sum.y + y }));
  const inwardLength = Math.hypot(inward.x, inward.y);
  return (
    <span
      aria-hidden="true"
      data-corner-cue=""
      className="pointer-events-none absolute z-10 -translate-1/2 rounded-full"
      style={{
        left: tip.x + (inward.x / inwardLength) * INWARD_SHIFT_PX,
        top: tip.y + (inward.y / inwardLength) * INWARD_SHIFT_PX,
        width: MARK_SIZE_PX,
        height: MARK_SIZE_PX,
      }}
    >
      <TutorialCue kind="mark" recallId={recallId} ground="light" />
    </span>
  );
}
