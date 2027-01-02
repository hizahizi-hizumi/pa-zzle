import { type CSSProperties, memo, useId, useMemo } from "react";

import {
  getPlacedTangramPolygon,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import type {
  DecimalPoint,
  TangramPolygon,
} from "@/games/tangram/puzzle/geometry";
import {
  type BoardLayout,
  createOutlinePath,
  toBoardPoint,
} from "@/games/tangram/ui/board/board-geometry";
import { CLEAR_CHORD_OFFSET_MS } from "@/games/tangram/ui/board/clear/clear-timing";
import type { TangramSolvedView } from "@/games/tangram/ui/board/clear/solved-view";
import { listPieceSeams } from "@/games/tangram/ui/board/piece-seams";
import { cn } from "@/lib/utils";

type TangramSeamsProps = {
  outline: TangramPolygon;
  puzzleState: TangramState;
  layout: BoardLayout;
  /** 影から持ち上げて運んでいるピース。 */
  carriedPieceIndex: number | null;
  /** 影がどう分かれたかは解いて初めて分かるので、解き終えたら、境目に明るい線を重ねて見せる。 */
  solvedView: TangramSolvedView | null;
};

/** 面が縁まで塗ってあるピースどうしの境目を、どこでも同じ太さの線で見せる。 */
function TangramSeamsArt({
  outline,
  puzzleState,
  layout,
  carriedPieceIndex,
  solvedView,
}: TangramSeamsProps) {
  const clipId = `tangram-seams-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const seams = useMemo(
    () =>
      listPieceSeams(
        [...puzzleState.keys()]
          .filter((pieceIndex) => pieceIndex !== carriedPieceIndex)
          .map((pieceIndex) => getPlacedTangramPolygon(puzzleState, pieceIndex))
          .filter((polygon) => polygon !== null),
      ),
    [puzzleState, carriedPieceIndex],
  );

  function formatPoint(point: DecimalPoint): string {
    const { x, y } = toBoardPoint(layout, point);
    return `${x.toFixed(3)} ${y.toFixed(3)}`;
  }

  const seamPaths = seams.map(([start, end]) => {
    const d = `M${formatPoint(start)}L${formatPoint(end)}`;
    const straight =
      Math.abs(start.x - end.x) < 1e-6 || Math.abs(start.y - end.y) < 1e-6;
    return (
      <path
        key={d}
        d={d}
        className={cn(
          "fill-none stroke-(length:--border-width-play-rule-strong)",
          // 1倍の画素でも、縦と横の線がにじまず同じ太さになるようにする。
          straight && "[shape-rendering:crispEdges]",
        )}
      />
    );
  });

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <clipPath id={clipId}>
        <path d={createOutlinePath(layout, outline)} />
      </clipPath>
      {/* 線の端が、交わる境目とのあいだに隙間を残さないよう、四角い端で伸ばし、影の外へ出た分を切る。 */}
      <g clipPath={`url(#${clipId})`} className="[stroke-linecap:square]">
        <g className="stroke-play-recess">{seamPaths}</g>
        {solvedView !== null && (
          <g
            className={cn(
              "stroke-play-touch",
              solvedView === "lighting" && "tangram-seams-lighting",
            )}
            style={
              {
                "--tangram-seam-delay": `${CLEAR_CHORD_OFFSET_MS}ms`,
              } as CSSProperties
            }
          >
            {seamPaths}
          </g>
        )}
      </g>
    </svg>
  );
}

export const TangramSeams = memo(TangramSeamsArt);
