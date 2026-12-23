import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { HowToPlayLineTraceHint } from "@/components/HowToPlayLineTraceHint";
import {
  getLineConnectNeighborCell,
  type LineConnectBoard,
  lineConnectDirections,
} from "@/games/line-connect/puzzle/board";
import type { LineConnectExampleHint } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/example-board";
import {
  getLineConnectFigureCellBoxStyle,
  getLineConnectFigureTraceBoxStyle,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-size";

type HintLayerProps = {
  board: LineConnectBoard;
  hint: LineConnectExampleHint;
  /** 同じマスに ✓ / ✕ の印があるか。 */
  framesMark: boolean;
};

/** 次に押すマスか、なぞる向きの手がかり。布は、テーマによらず明るい。 */
export function HintLayer({ board, hint, framesMark }: HintLayerProps) {
  const { cell, traceFrom } = hint;
  const direction =
    traceFrom === null
      ? undefined
      : lineConnectDirections.find(
          (candidate) =>
            getLineConnectNeighborCell(board, traceFrom, candidate) === cell,
        );
  return (
    <span
      aria-hidden="true"
      data-hinted-cell={cell}
      className="pointer-events-none absolute"
      style={
        traceFrom === null
          ? getLineConnectFigureCellBoxStyle(board, cell)
          : getLineConnectFigureTraceBoxStyle(board, traceFrom, cell)
      }
    >
      {direction === undefined ? (
        <HowToPlayPressHint
          frame={framesMark ? "outside" : "edge"}
          outline="slightly-rounded"
          pointer="outside-corner"
          ground="light"
        />
      ) : (
        <HowToPlayLineTraceHint direction={direction} ground="light" />
      )}
    </span>
  );
}
