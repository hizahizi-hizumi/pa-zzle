import { playPartStyles } from "@/components/play-part-styles";
import type { TangramOperation } from "@/games/tangram/play/operation";
import {
  listOtherPlacedTangramPolygons,
  type TangramBoard,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import { listTangramBlockingEdges } from "@/games/tangram/puzzle/covered-area";
import {
  type DecimalPoint,
  toDecimalPoint,
} from "@/games/tangram/puzzle/geometry";
import {
  type BoardLayout,
  toBoardPoint,
} from "@/games/tangram/ui/board/board-geometry";

const CORNER_RADIUS_PX = 4;

type TangramRejectionCueProps = {
  board: TangramBoard;
  puzzleState: TangramState;
  layout: BoardLayout;
  rejection: Extract<TangramOperation, { type: "rejected" }>;
};

/**
 * 置けない所で離した理由。はみ出すか重なるときは、ピースの中を通ってつかえた縁を示す。どこにもつかえていないのに近くに
 * 合わせる角が無いときは、合わせる先になる角を示す。どの角に合わせればよいかは教えないよう、全部の角を同じに見せる。
 */
export function TangramRejectionCue({
  board,
  puzzleState,
  layout,
  rejection: { pieceIndex, obstacle, center },
}: TangramRejectionCueProps) {
  function formatPoint(point: DecimalPoint): string {
    const { x, y } = toBoardPoint(layout, point);
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  }

  function renderCorners() {
    const corners = [
      board.outline,
      ...listOtherPlacedTangramPolygons(puzzleState, pieceIndex),
    ].flat();
    // 影とピースが同じ所に持つ角は、1つにまとめる。
    return Array.from(
      new Set(corners.map((corner) => formatPoint(toDecimalPoint(corner)))),
      (point) => {
        const [x, y] = point.split(" ");
        return (
          <circle
            key={point}
            cx={x}
            cy={y}
            r={CORNER_RADIUS_PX}
            className={playPartStyles.outlinedTouch}
          />
        );
      },
    );
  }

  function renderBlockingEdges() {
    const path = listTangramBlockingEdges(
      board,
      puzzleState,
      pieceIndex,
      center,
    )
      .map((edge) => `M${edge.map(formatPoint).join("L")}`)
      .join("");
    return (
      <>
        {/* 濃いピースの上でも線が見えるよう、下に明るい線を敷く。 */}
        <path d={path} className="fill-none stroke-7 stroke-play-touch" />
        <path d={path} className={playPartStyles.wrongOutline} />
      </>
    );
  }

  return (
    <svg
      aria-hidden="true"
      data-rejection-cue={obstacle}
      className="tangram-rejection-cue pointer-events-none absolute inset-0 z-30 size-full overflow-visible"
    >
      {obstacle === "no-corner" ? renderCorners() : renderBlockingEdges()}
    </svg>
  );
}
