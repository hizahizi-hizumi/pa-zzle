import type { Ref } from "react";

import {
  findLineConnectTerminalLine,
  getLineConnectCellPosition,
  type LineConnectBoard,
  listLineConnectCells,
} from "@/games/line-connect/puzzle/board";
import type { LineConnectLines } from "@/games/line-connect/puzzle/state";
import {
  getLineConnectGripHead,
  type LineConnectGrip,
} from "@/games/line-connect/puzzle/transitions";
import {
  getLineConnectLineColor,
  LINE_CONNECT_CLOTH_COLOR,
} from "@/games/line-connect/ui/board/line-colors";

export const lineConnectFigureParts = {
  terminal: "data-terminal",
  clearTrace: "data-clear-trace",
} as const;

type LineConnectFigureProps = {
  board: LineConnectBoard;
  lines: LineConnectLines;
  /** なぞっている間の切断を確定するまで、元の道筋を薄く残して見せる線。 */
  suspendedLines?: LineConnectLines;
  heldGrip?: LineConnectGrip | null;
  leftoverCells?: readonly number[];
  solved?: boolean;
  ref?: Ref<SVGSVGElement>;
};

const GRID_COLOR = "#ddd3bf";
const LINE_WIDTH = 0.34;
const TERMINAL_RADIUS = 0.35;

function getCellCenter(
  board: LineConnectBoard,
  cell: number,
): { x: number; y: number } {
  const { row, column } = getLineConnectCellPosition(board, cell);
  return { x: column + 0.5, y: row + 0.5 };
}

function describePath(
  board: LineConnectBoard,
  path: readonly number[],
): string {
  return path
    .map(function describePoint(cell, index) {
      const { x, y } = getCellCenter(board, cell);
      return `${index === 0 ? "M" : "L"}${x} ${y}`;
    })
    .join("");
}

export function LineConnectFigure({
  board,
  lines,
  suspendedLines = [],
  heldGrip = null,
  leftoverCells = [],
  solved = false,
  ref,
}: LineConnectFigureProps) {
  const { width, height } = board;
  const heldHead =
    heldGrip === null
      ? null
      : {
          ...getCellCenter(board, getLineConnectGripHead(heldGrip)),
          color: getLineConnectLineColor(heldGrip.line),
        };
  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <rect width={width} height={height} rx={0.14} fill={GRID_COLOR} />
      {listLineConnectCells(board).map(function renderCell(cell) {
        const { x, y } = getCellCenter(board, cell);
        return (
          <rect
            key={cell}
            x={x - 0.47}
            y={y - 0.47}
            width={0.94}
            height={0.94}
            rx={0.08}
            fill={LINE_CONNECT_CLOTH_COLOR}
          />
        );
      })}
      {leftoverCells.map(function renderLeftover(cell) {
        const { x, y } = getCellCenter(board, cell);
        return (
          <rect
            key={cell}
            data-leftover-cell={cell}
            x={x - 0.42}
            y={y - 0.42}
            width={0.84}
            height={0.84}
            rx={0.08}
            fill="#ffffff"
            stroke="#3f3a30"
            strokeWidth={0.06}
            strokeDasharray="0.14 0.1"
            className="animate-pulse motion-reduce:animate-none"
          />
        );
      })}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {suspendedLines.map((path, line) =>
          path.length === 0 ? null : (
            <path
              // biome-ignore lint/suspicious/noArrayIndexKey: 並びの位置が線の番号そのもの
              key={line}
              data-suspended-line={line}
              d={describePath(board, path)}
              stroke={getLineConnectLineColor(line)}
              strokeWidth={LINE_WIDTH / 2}
              opacity={0.35}
            />
          ),
        )}
        {lines.map((path, line) =>
          path.length === 0 ? null : (
            <path
              // biome-ignore lint/suspicious/noArrayIndexKey: 並びの位置が線の番号そのもの
              key={line}
              data-line={line}
              d={describePath(board, path)}
              stroke={getLineConnectLineColor(line)}
              strokeWidth={LINE_WIDTH}
            />
          ),
        )}
        {solved
          ? lines.map((path, line) => (
              <path
                // biome-ignore lint/suspicious/noArrayIndexKey: 並びの位置が線の番号そのもの
                key={line}
                {...{ [lineConnectFigureParts.clearTrace]: line }}
                d={describePath(board, path)}
                pathLength={1}
                strokeDasharray="1 2"
                stroke="#ffffff"
                strokeWidth={LINE_WIDTH / 3}
                opacity={0.75}
              />
            ))
          : null}
      </g>
      {heldHead === null ? null : (
        <circle
          data-held-head={heldGrip?.line}
          cx={heldHead.x}
          cy={heldHead.y}
          r={0.43}
          fill="none"
          stroke={heldHead.color}
          strokeWidth={0.07}
        />
      )}
      {board.pairs.flat().map(function renderTerminal(cell) {
        const { x, y } = getCellCenter(board, cell);
        const line = findLineConnectTerminalLine(board, cell)!;
        return (
          <g
            key={cell}
            {...{ [lineConnectFigureParts.terminal]: cell }}
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
          >
            <circle
              cx={x}
              cy={y}
              r={TERMINAL_RADIUS}
              fill={getLineConnectLineColor(line)}
            />
            <text
              x={x}
              y={y}
              dy="0.35em"
              textAnchor="middle"
              fontSize={0.46}
              fontWeight={700}
              fill="#ffffff"
              className="font-sans"
            >
              {line + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
