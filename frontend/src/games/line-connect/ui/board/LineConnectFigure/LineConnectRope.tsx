import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  describeLineConnectStitches,
  describeLineConnectThreadPiece,
  LINE_CONNECT_ROPE_STITCH_WIDTH,
} from "@/games/line-connect/ui/board/figure-geometry";
import {
  getLineConnectLineColor,
  mixLineConnectColor,
} from "@/games/line-connect/ui/board/line-colors";

type RopeLayer = "thread" | "stitches";

type LineConnectRopeProps = {
  board: LineConnectBoard;
  line: number;
  route: readonly number[];
  /** そのマスの綱に付ける属性。描かないマスは `null`。 */
  getPartAttributes: (
    layer: RopeLayer,
    cell: number,
  ) => Record<string, number> | null;
};

const ROPE_WIDTH = 0.46;

const ropeStitch = {
  interval: 0.24,
  length: 0.84,
  reach: (ROPE_WIDTH - LINE_CONNECT_ROPE_STITCH_WIDTH) / 2,
};

/** 長い目を寝かせて重ねた、綱のような縫い目と、目の下の暗い糸。1マスずつ動かせるように分けて描く。 */
export function LineConnectRope({
  board,
  line,
  route,
  getPartAttributes,
}: LineConnectRopeProps) {
  const color = getLineConnectLineColor(line);
  const stitches = describeLineConnectStitches(board, route, ropeStitch);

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
      <g
        stroke={mixLineConnectColor(color, 68, "#000000")}
        strokeWidth={ROPE_WIDTH - LINE_CONNECT_ROPE_STITCH_WIDTH * 0.7}
      >
        {renderPieces("thread", (index) =>
          describeLineConnectThreadPiece(board, route, index),
        )}
      </g>
      <g
        stroke={mixLineConnectColor(color, 86, "#ffffff")}
        strokeWidth={LINE_CONNECT_ROPE_STITCH_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {renderPieces("stitches", (index) => stitches[index])}
      </g>
    </g>
  );
}
