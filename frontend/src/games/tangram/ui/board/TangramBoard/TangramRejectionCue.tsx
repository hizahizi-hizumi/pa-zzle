import {
  playLiftedOutlineClassNames,
  playPartStyles,
} from "@/components/play-part-styles";
import type { TangramOperation } from "@/games/tangram/play/operation";
import type { TangramBoard, TangramState } from "@/games/tangram/puzzle/board";
import { getPlacedTangramPolygon } from "@/games/tangram/puzzle/board";
import {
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

/** はみ出しがわずかでも線に見えるよう、つかえた影の縁を、この長さまで両側へ伸ばす。 */
const SHORTEST_EDGE_PX = 28;

type TangramRejectionCueProps = {
  board: TangramBoard;
  puzzleState: TangramState;
  layout: BoardLayout;
  rejection: Extract<TangramOperation, { type: "rejected" }>;
};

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

  function stretchEdge([start, end]: DecimalEdge): DecimalEdge {
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    const ratio = Math.max(
      0,
      (SHORTEST_EDGE_PX / layout.unitPx / length - 1) / 2,
    );
    const [x, y] = [(end.x - start.x) * ratio, (end.y - start.y) * ratio];
    return [
      { x: start.x - x, y: start.y - y },
      { x: end.x + x, y: end.y + y },
    ];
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
      {/* 濃いピースの上でも線が見えるよう、下に明るい線を敷く。 */}
      <path d={path} className="fill-none stroke-7 stroke-play-touch" />
      <path d={path} className={playPartStyles.wrongOutline} />
    </svg>
  );
}
