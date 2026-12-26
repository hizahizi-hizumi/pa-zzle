import type { Ref } from "react";

import {
  type LineConnectBasting,
  type LineConnectBastings,
  orientLineConnectBastingFrom,
} from "@/games/line-connect/puzzle/basting";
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
  LINE_CONNECT_PART_CELL_ATTRIBUTE,
  lineConnectFigureParts,
  lineConnectPartOriginStyle,
} from "@/games/line-connect/ui/board/figure-parts";
import { listLineConnectBrokenStretches } from "@/games/line-connect/ui/board/LineConnectFigure/broken-stretches";
import { LineConnectBastingThread } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectBastingThread";
import { LineConnectButton } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectButton";
import { LineConnectCloth } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectCloth";
import { LineConnectFilledCell } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectFilledCell";
import { LineConnectFinishedLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectFinishedLine";
import { LineConnectGrid } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectGrid";
import { LineConnectHeldMark } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectHeldMark";
import { LineConnectHem } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectHem";
import { LineConnectLooseLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectLooseLine";
import { LineConnectNeedle } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectNeedle";
import { LineConnectUnravelingLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectUnravelingLine";
import { getLineConnectLineColor } from "@/games/line-connect/ui/board/line-colors";
import type { LineConnectRecentCut } from "@/games/line-connect/ui/board/recent-cut";

type LineConnectFigureProps = {
  board: LineConnectBoard;
  lines: LineConnectLines;
  bastings?: LineConnectBastings;
  /** なぞっている間の切断を確定するまで、元の道筋を縫い穴で残して見せる線。 */
  suspendedLines?: LineConnectLines;
  /** ほどける動きを見せる切れ方。動きのときだけ見える。 */
  recentCuts?: readonly LineConnectRecentCut[];
  heldHead?: LineConnectHeldHead | null;
  leftoverCells?: readonly number[];
  /** 進めなかったマス。動きのときだけ見える印を、このマスに置く。 */
  blockedStep?: LineConnectBlockedStep | null;
  solved?: boolean;
  ref?: Ref<SVGSVGElement>;
};

/** 余ったマスの四隅を囲む目。マスの辺の中央を通るしつけ糸と、重ならない。 */
const LEFTOVER_CORNERS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
]
  .map(
    ([toX, toY]) =>
      `M${toX! * 0.33} ${toY! * 0.17}V${toY! * 0.33}H${toX! * 0.17}`,
  )
  .join("");
const LEFTOVER_MARK_WIDTH = 0.055;

/** 通れない丸に広がる輪。盤面の端の丸でも、布の縁の中に収まる大きさにする。 */
const REFUSAL_RING_RADIUS = 0.57;
const REFUSAL_RING_WIDTH = 0.07;

export function LineConnectFigure({
  board,
  lines,
  bastings = [],
  suspendedLines = [],
  recentCuts = [],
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
  const heldLinePath =
    loosePaths.find(({ path }) => path.at(-1) === heldHead?.cell)?.path ?? null;
  const heldBasting =
    heldHead === null
      ? null
      : (orientLineConnectBastingFrom(bastings, heldHead.cell)?.toReversed() ??
        null);
  const heldPath = heldHead?.path ?? heldLinePath ?? heldBasting;

  const heldLine = heldHead?.line ?? null;
  const heldThreadColor =
    heldLine === null
      ? "var(--play-line-color)"
      : getLineConnectLineColor(heldLine);

  function renderLooseLine({ line, path }: (typeof loosePaths)[number]) {
    return (
      <LineConnectLooseLine
        key={path[0]}
        board={board}
        line={line}
        path={path}
        held={path === heldLinePath}
      />
    );
  }

  function isHeldBasting(basting: LineConnectBasting) {
    return heldBasting !== null && basting.includes(heldBasting.at(-1)!);
  }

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
      <LineConnectHem width={width} height={height} finished={solved} />
      {routes.map((route, line) =>
        route === null ? null : (
          <g
            // biome-ignore lint/suspicious/noArrayIndexKey: 並びの位置が線の番号そのもの
            key={line}
          >
            {route.map((cell) => (
              <g
                key={cell}
                {...{
                  [lineConnectFigureParts.finishedCloth]: line,
                  [LINE_CONNECT_PART_CELL_ATTRIBUTE]: cell,
                }}
              >
                <LineConnectFilledCell board={board} line={line} cell={cell} />
              </g>
            ))}
          </g>
        ),
      )}
      {blockedStep === null || blockedStep.cell === null ? null : (
        <rect
          {...{ [lineConnectFigureParts.unreachedMark]: blockedStep.cell }}
          {...getCellRect(blockedStep.cell)}
          // 素の布にも、どの色で埋まったマスにも溶けないよう、地の色を透かして暗くする。
          className="fill-play-given"
          fillOpacity={0.6}
          opacity={0}
        />
      )}
      {solved
        ? routes.map((route, line) =>
            route?.map((cell, index) => (
              <g
                key={cell}
                {...{ [lineConnectFigureParts.clearCell]: line }}
                data-order={index / route.length}
              >
                <LineConnectFilledCell
                  board={board}
                  line={line}
                  cell={cell}
                  depth="finished"
                />
              </g>
            )),
          )
        : null}
      <LineConnectGrid width={width} height={height} />
      {leftoverCells.map(function renderLeftover(cell) {
        const { x, y } = getLineConnectCellCenter(board, cell);
        return (
          <path
            key={cell}
            {...{ [lineConnectFigureParts.leftoverCell]: cell }}
            transform={`translate(${x} ${y})`}
            d={LEFTOVER_CORNERS}
            fill="none"
            className="stroke-play-line"
            strokeWidth={LEFTOVER_MARK_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      })}
      <g fill="none">
        <g data-suspended-lines="">
          {suspendedLines.flatMap((paths, line) =>
            paths.map((path, side) =>
              path.length === 0 ? null : (
                <path
                  // biome-ignore lint/suspicious/noArrayIndexKey: 並びの位置が線の番号と丸の側そのもの
                  key={`${line}-${side}`}
                  data-line={line}
                  d={listLineConnectBrokenStretches(path, lines[line]!)
                    .map((stretch) => describeLineConnectThread(board, stretch))
                    .join("")}
                  stroke={getLineConnectLineColor(line)}
                  strokeWidth={0.05}
                  strokeDasharray="0.05 0.13"
                  opacity={0.6}
                />
              ),
            ),
          )}
        </g>
        {bastings.map((basting) =>
          isHeldBasting(basting) ? null : (
            <LineConnectBastingThread
              key={basting[0]}
              board={board}
              basting={basting}
              held={false}
            />
          ),
        )}
        <g data-shown-lines="">
          {loosePaths
            .filter(({ path }) => path !== heldLinePath)
            .map(renderLooseLine)}
          {recentCuts
            // 来た道を戻るか引き直すかしてつながった線には、切れた姿を重ねない。
            .filter(({ line }) => routes[line] === null)
            .map((cut) => (
              <LineConnectUnravelingLine
                key={`${cut.noticeId}-${cut.line}`}
                board={board}
                cut={cut}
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
          {heldHead === null ? null : (
            <g {...{ [lineConnectFigureParts.heldHead]: heldHead.cell }}>
              <LineConnectHeldMark
                board={board}
                cell={heldHead.cell}
                threadColor={heldThreadColor}
              />
            </g>
          )}
          {/* 針へ続く縫い目を枠で切らないよう、握っている糸は枠の上に描く。 */}
          {loosePaths
            .filter(({ path }) => path === heldLinePath)
            .map(renderLooseLine)}
        </g>
        {heldBasting !== null ? (
          <LineConnectBastingThread board={board} basting={heldBasting} held />
        ) : null}
      </g>
      {heldHead !== null && heldPath !== null && heldPath.length >= 2 ? (
        <g {...{ [lineConnectFigureParts.heldHead]: heldHead.cell }}>
          <LineConnectNeedle
            board={board}
            path={heldPath}
            threadColor={heldThreadColor}
          />
        </g>
      ) : null}
      {blockedStep?.reason === "other-terminal" && blockedStep.cell !== null ? (
        <circle
          {...{ [lineConnectFigureParts.refusalRing]: blockedStep.cell }}
          cx={getLineConnectCellCenter(board, blockedStep.cell).x}
          cy={getLineConnectCellCenter(board, blockedStep.cell).y}
          r={REFUSAL_RING_RADIUS}
          fill="none"
          stroke={getLineConnectLineColor(
            findLineConnectTerminalLine(board, blockedStep.cell) ?? 0,
          )}
          strokeWidth={REFUSAL_RING_WIDTH}
          opacity={0}
          style={lineConnectPartOriginStyle}
        />
      ) : null}
      {board.pairs.flatMap((pair, line) =>
        pair.map((cell) => (
          <LineConnectButton key={cell} board={board} line={line} cell={cell} />
        )),
      )}
    </svg>
  );
}
