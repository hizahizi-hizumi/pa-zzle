import type { Ref } from "react";

import {
  findLineConnectTerminalLine,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import type {
  LineConnectBlockedStep,
  LineConnectHeldHead,
} from "@/games/line-connect/puzzle/drawing";
import {
  findLineConnectRoute,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";
import {
  describeLineConnectThread,
  getLineConnectCellCenter,
} from "@/games/line-connect/ui/board/figure-geometry";
import {
  lineConnectFigureParts,
  lineConnectPartOriginStyle,
} from "@/games/line-connect/ui/board/figure-parts";
import { LineConnectButton } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectButton";
import { LineConnectCloth } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectCloth";
import { LineConnectFinishedLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectFinishedLine";
import { LineConnectLooseLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectLooseLine";
import { LineConnectNeedle } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectNeedle";
import {
  getLineConnectLineColor,
  LINE_CONNECT_CLOTH_COLOR,
} from "@/games/line-connect/ui/board/line-colors";

type LineConnectFigureProps = {
  board: LineConnectBoard;
  lines: LineConnectLines;
  /** なぞっている間の切断を確定するまで、元の道筋を縫い穴で残して見せる線。 */
  suspendedLines?: LineConnectLines;
  heldHead?: LineConnectHeldHead | null;
  leftoverCells?: readonly number[];
  /** 進めなかったマス。動きのときだけ見える印を、このマスに置く。 */
  blockedStep?: LineConnectBlockedStep | null;
  solved?: boolean;
  ref?: Ref<SVGSVGElement>;
};

export function LineConnectFigure({
  board,
  lines,
  suspendedLines = [],
  heldHead = null,
  leftoverCells = [],
  blockedStep = null,
  solved = false,
  ref,
}: LineConnectFigureProps) {
  const { width, height } = board;
  const routes = lines.map((_, line) =>
    findLineConnectRoute(board, lines, line),
  );
  const loosePaths = lines.flatMap((paths, line) =>
    routes[line] === null
      ? paths.flatMap((path) => (path.length === 0 ? [] : [{ line, path }]))
      : [],
  );
  const heldPath =
    loosePaths.find(({ path }) => path.at(-1) === heldHead?.cell)?.path ?? null;

  function getCellRect(cell: number) {
    const { x, y } = getLineConnectCellCenter(board, cell);
    return { x: x - 0.5, y: y - 0.5, width: 1, height: 1 };
  }

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <LineConnectCloth width={width} height={height} />
      {routes.map((route, line) =>
        route === null ? null : (
          <g
            // biome-ignore lint/suspicious/noArrayIndexKey: 並びの位置が線の番号そのもの
            key={line}
            {...{ [lineConnectFigureParts.finishedCloth]: line }}
            fill={getLineConnectLineColor(line)}
            fillOpacity={0.24}
          >
            {route.map((cell) => (
              <rect key={cell} {...getCellRect(cell)} />
            ))}
          </g>
        ),
      )}
      {blockedStep === null || blockedStep.cell === null ? null : (
        <rect
          {...{ [lineConnectFigureParts.unreachedMark]: blockedStep.cell }}
          {...getCellRect(blockedStep.cell)}
          fill="#b9aa8a"
          opacity={0}
        />
      )}
      {leftoverCells.map(function renderLeftover(cell) {
        const { x, y } = getLineConnectCellCenter(board, cell);
        return (
          <rect
            key={cell}
            {...{ [lineConnectFigureParts.leftoverCell]: cell }}
            x={x - 0.33}
            y={y - 0.33}
            width={0.66}
            height={0.66}
            rx={0.1}
            fill="none"
            stroke="#5b5347"
            strokeWidth={0.06}
            strokeDasharray="0.14 0.1"
            style={lineConnectPartOriginStyle}
          />
        );
      })}
      {solved
        ? routes.map((route, line) =>
            route?.map((cell, index) => (
              <rect
                key={cell}
                {...{ [lineConnectFigureParts.clearCell]: line }}
                data-order={index / route.length}
                {...getCellRect(cell)}
                fill={`color-mix(in srgb, ${getLineConnectLineColor(line)} 52%, ${LINE_CONNECT_CLOTH_COLOR})`}
              />
            )),
          )
        : null}
      <g fill="none">
        <g data-suspended-lines="">
          {suspendedLines.flatMap((paths, line) =>
            paths.map((path, side) =>
              path.length === 0 ? null : (
                <path
                  // biome-ignore lint/suspicious/noArrayIndexKey: 並びの位置が線の番号と丸の側そのもの
                  key={`${line}-${side}`}
                  data-line={line}
                  d={describeLineConnectThread(board, path)}
                  stroke={getLineConnectLineColor(line)}
                  strokeWidth={0.08}
                  strokeDasharray="0.08 0.11"
                  opacity={0.7}
                />
              ),
            ),
          )}
        </g>
        <g data-shown-lines="">
          {loosePaths.map(({ line, path }) => (
            <LineConnectLooseLine
              key={path[0]}
              board={board}
              line={line}
              path={path}
              held={path === heldPath}
            />
          ))}
          {routes.map((route, line) =>
            route === null ? null : (
              <LineConnectFinishedLine
                // biome-ignore lint/suspicious/noArrayIndexKey: 並びの位置が線の番号そのもの
                key={line}
                board={board}
                line={line}
                route={route}
              />
            ),
          )}
        </g>
        {solved
          ? routes.map((route, line) => (
              <path
                // biome-ignore lint/suspicious/noArrayIndexKey: 並びの位置が線の番号そのもの
                key={line}
                {...{ [lineConnectFigureParts.clearTrace]: line }}
                d={describeLineConnectThread(board, route ?? [])}
                pathLength={1}
                stroke="#ffffff"
                strokeWidth={0.5}
                strokeDasharray="0.12 2"
                opacity={0}
              />
            ))
          : null}
      </g>
      {heldHead === null ? null : (
        <circle
          {...{ [lineConnectFigureParts.heldHead]: heldHead.line }}
          cx={getLineConnectCellCenter(board, heldHead.cell).x}
          cy={getLineConnectCellCenter(board, heldHead.cell).y}
          r={0.45}
          fill="none"
          stroke={getLineConnectLineColor(heldHead.line)}
          strokeWidth={0.06}
        />
      )}
      {heldPath === null ? null : (
        <LineConnectNeedle board={board} path={heldPath} />
      )}
      {board.pairs.flatMap((pair, line) =>
        pair.map((cell) => (
          <LineConnectButton key={cell} board={board} line={line} cell={cell} />
        )),
      )}
      {blockedStep?.reason === "other-terminal" && blockedStep.cell !== null ? (
        // 盤面の外の文字に輪が重ならないよう、入れ子の svg の枠で切り取る。
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          overflow="hidden"
        >
          <circle
            {...{ [lineConnectFigureParts.refusalRing]: blockedStep.cell }}
            cx={getLineConnectCellCenter(board, blockedStep.cell).x}
            cy={getLineConnectCellCenter(board, blockedStep.cell).y}
            r={1}
            fill="none"
            stroke={getLineConnectLineColor(
              findLineConnectTerminalLine(board, blockedStep.cell) ?? 0,
            )}
            strokeWidth={0.12}
            opacity={0}
            style={lineConnectPartOriginStyle}
          />
        </svg>
      ) : null}
    </svg>
  );
}
