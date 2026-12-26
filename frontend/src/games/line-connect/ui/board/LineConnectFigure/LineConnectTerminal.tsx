import { playPartStyles } from "@/components/play-part-styles";
import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import { getLineConnectCellCenter } from "@/games/line-connect/ui/board/figure-geometry";
import {
  lineConnectFigureParts,
  lineConnectPartOriginStyle,
} from "@/games/line-connect/ui/board/figure-parts";

type LineConnectTerminalProps = {
  board: LineConnectBoard;
  line: number;
  cell: number;
  connected: boolean;
  /** 進めなかった丸の組。動きの間だけ、丸を間違いの色で塗る。 */
  refused: boolean;
};

const TERMINAL_RADIUS = 0.377;

export function LineConnectTerminal({
  board,
  line,
  cell,
  connected,
  refused,
}: LineConnectTerminalProps) {
  const { x, y } = getLineConnectCellCenter(board, cell);

  function renderDisc(faceClassName: string, numberClassName: string) {
    return (
      <>
        <circle cx={x} cy={y} r={TERMINAL_RADIUS} className={faceClassName} />
        <text
          x={x}
          y={y}
          dy="0.35em"
          textAnchor="middle"
          fontSize={0.5}
          className={numberClassName}
        >
          {line + 1}
        </text>
      </>
    );
  }

  return (
    <g
      {...{
        [lineConnectFigureParts.terminal]: cell,
        [lineConnectFigureParts.terminalLine]: line,
      }}
      style={lineConnectPartOriginStyle}
    >
      {connected
        ? renderDisc("fill-play-own", playPartStyles.onFilledFace)
        : renderDisc(playPartStyles.touch, playPartStyles.given)}
      {refused && (
        <g {...{ [lineConnectFigureParts.refusedTerminal]: cell }} opacity={0}>
          {renderDisc(playPartStyles.wrongFace, playPartStyles.onFilledFace)}
        </g>
      )}
    </g>
  );
}
