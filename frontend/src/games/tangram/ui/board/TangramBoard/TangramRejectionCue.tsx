import {
  playLiftedOutlineClassNames,
  playPartStyles,
} from "@/components/play-part-styles";
import type { TangramOperation } from "@/games/tangram/play/operation";
import type { TangramBoard, TangramState } from "@/games/tangram/puzzle/board";
import { getPlacedTangramPolygon } from "@/games/tangram/puzzle/board";
import {
  type BlockingEdge,
  type DecimalEdge,
  findTangramBlockers,
} from "@/games/tangram/puzzle/covered-area";
import {
  type DecimalPoint,
  toDecimalPoint,
} from "@/games/tangram/puzzle/geometry";
import { createPolygonAt } from "@/games/tangram/puzzle/piece-coverage";
import {
  type BoardLayout,
  toBoardPoint,
} from "@/games/tangram/ui/board/board-geometry";
import { cn } from "@/lib/utils";

/** はみ出しがわずかでも線に見えるよう、つかえた影の縁を、この長さまで伸ばす。 */
const SHORTEST_EDGE_PX = 28;

type TangramRejectionCueProps = {
  board: TangramBoard;
  puzzleState: TangramState;
  layout: BoardLayout;
  rejection: Extract<TangramOperation, { type: "rejected" }>;
};

/** 濃いピースの上でも赤い線が見えるよう、両側へ明るい線をはみ出させる太さ。 */
const BACKING_STROKE_WIDTH =
  "calc(var(--border-width-play-wrong) + var(--border-width-play-barrier) * 2)";

function getDistance(from: DecimalPoint, to: DecimalPoint): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

/**
 * 置けない所で離した理由。はみ出したときはつかえた影の縁を、重なったときは相手のピースの輪郭の全体を示す。重なった所だけを
 * 示すと、わずかに重なったときと、中にすっぽり入ったときに、どのピースにつかえたかが読めない。
 */
export function TangramRejectionCue({
  board,
  puzzleState,
  layout,
  rejection: { pieceIndex, center },
}: TangramRejectionCueProps) {
  function toPath(points: readonly DecimalPoint[]): string {
    return `M${points
      .map((point) => toBoardPoint(layout, point))
      .map(({ x, y }) => `${x.toFixed(2)} ${y.toFixed(2)}`)
      .join("L")}`;
  }

  /** 影の辺の端は越えない。 */
  function stretchEdge({ blocked, side }: BlockingEdge): DecimalEdge {
    const [from, to] = side;
    const sideLength = getDistance(from, to);
    const length = Math.min(
      sideLength,
      Math.max(getDistance(...blocked), SHORTEST_EDGE_PX / layout.unitPx),
    );
    const middle =
      (getDistance(from, blocked[0]) + getDistance(from, blocked[1])) / 2;
    const start = Math.min(
      sideLength - length,
      Math.max(0, middle - length / 2),
    );
    function getPointAt(distance: number): DecimalPoint {
      const ratio = distance / sideLength;
      return {
        x: from.x + (to.x - from.x) * ratio,
        y: from.y + (to.y - from.y) * ratio,
      };
    }
    return [getPointAt(start), getPointAt(start + length)];
  }

  const { silhouetteEdges, pieceIndexes } = findTangramBlockers(
    board,
    puzzleState,
    pieceIndex,
    center,
  );
  const path = [
    ...silhouetteEdges.map((edge) => toPath(stretchEdge(edge))),
    ...pieceIndexes.map(
      (blockerIndex) =>
        `${toPath(getPlacedTangramPolygon(puzzleState, blockerIndex)!.map(toDecimalPoint))}Z`,
    ),
  ].join("");
  return (
    <svg
      aria-hidden="true"
      data-rejection-cue=""
      className="tangram-rejection-cue pointer-events-none absolute inset-0 z-30 size-full overflow-visible [stroke-linejoin:round]"
    >
      {/* 動きを減らす設定では、ピースがすぐ手元へ戻るので、離した所を輪郭だけで残す。 */}
      <path
        d={`${toPath(createPolygonAt(puzzleState, pieceIndex, center))}Z`}
        className={cn(
          "hidden fill-none motion-reduce:inline",
          playLiftedOutlineClassNames.onDarkFace,
        )}
      />
      <path
        d={path}
        className="fill-none stroke-play-touch"
        style={{ strokeWidth: BACKING_STROKE_WIDTH }}
      />
      <path d={path} className={playPartStyles.wrongOutline} />
    </svg>
  );
}
