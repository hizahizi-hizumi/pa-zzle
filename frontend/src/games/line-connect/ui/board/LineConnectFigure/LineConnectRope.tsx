import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  describeLineConnectSeams,
  describeLineConnectThreadPiece,
  getLineConnectClothUnit,
  LINE_CONNECT_TIGHT_THREAD_WIDTH,
} from "@/games/line-connect/ui/board/figure-geometry";
import {
  getLineConnectLineColor,
  LINE_CONNECT_CLOTH_COLOR,
  mixLineConnectColor,
} from "@/games/line-connect/ui/board/line-colors";

type RopeLayer = "thread" | "stitches";

type LineConnectRopeProps = {
  board: LineConnectBoard;
  line: number;
  route: readonly number[];
  /** そのマスの糸に付ける属性。描かないマスは `null`。 */
  getPartAttributes: (
    layer: RopeLayer,
    cell: number,
  ) => Record<string, number> | null;
};

/** 斜めの目が隙間なく並び、1本に締まった糸。1マスずつ動かせるように、糸と目の境を分けて描く。 */
export function LineConnectRope({
  board,
  line,
  route,
  getPartAttributes,
}: LineConnectRopeProps) {
  const color = getLineConnectLineColor(line);
  const seams = describeLineConnectSeams(board, route);

  function renderPieces(
    layer: RopeLayer,
    describePiece: (index: number) => string | undefined,
  ) {
    return route.map(function renderPiece(cell, index) {
      const attributes = getPartAttributes(layer, cell);
      return attributes === null ? null : (
        <path key={cell} {...attributes} d={describePiece(index)} />
      );
    });
  }

  return (
    <g fill="none">
      <g stroke={color} strokeWidth={LINE_CONNECT_TIGHT_THREAD_WIDTH}>
        {renderPieces("thread", (index) =>
          describeLineConnectThreadPiece(board, route, index),
        )}
      </g>
      <g
        stroke={mixLineConnectColor(color, 58, LINE_CONNECT_CLOTH_COLOR)}
        strokeWidth={getLineConnectClothUnit(board)}
      >
        {renderPieces("stitches", (index) => seams[index])}
      </g>
    </g>
  );
}
