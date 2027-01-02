import { HowToPlayCarryHint } from "@/components/HowToPlayCarryHint";
import type { TangramPolygon } from "@/games/tangram/puzzle/geometry";
import {
  type BoardLayout,
  type BoardPoint,
  createPieceFacePath,
} from "@/games/tangram/ui/board/board-geometry";

type CarryHintProps = {
  layout: BoardLayout;
  shape: TangramPolygon;
  /** 運ぶピースの、指で示した所。 */
  from: BoardPoint;
  /** 置いた姿の真ん中。 */
  to: BoardPoint;
};

/** 矢印を、指の印に掛からない所から始めるための、`from` からの長さ。 */
const ARROW_START_PX = 24;

export function CarryHint({ layout, shape, from, to }: CarryHintProps) {
  const ratio = ARROW_START_PX / Math.hypot(to.x - from.x, to.y - from.y);
  return (
    <HowToPlayCarryHint
      arrowStart={{
        x: from.x + (to.x - from.x) * ratio,
        y: from.y + (to.y - from.y) * ratio,
      }}
      arrowEnd={to}
      outline={{
        path: createPieceFacePath(layout, shape),
        transform: `translate(${to.x} ${to.y})`,
      }}
    />
  );
}
