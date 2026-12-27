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
  LINE_CONNECT_TIP_RING_RADIUS,
} from "@/games/line-connect/ui/board/figure-geometry";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";
import { listLineConnectBrokenStretches } from "@/games/line-connect/ui/board/LineConnectFigure/broken-stretches";
import { LineConnectBastingThread } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectBastingThread";
import { LineConnectFinishedLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectFinishedLine";
import { LineConnectGrid } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectGrid";
import { LineConnectHeldMark } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectHeldMark";
import { LineConnectLeftoverMark } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectLeftoverMark";
import { LineConnectLooseLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectLooseLine";
import { LineConnectTerminal } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectTerminal";
import { LineConnectUnravelingLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectUnravelingLine";
import { LineConnectUnreachedMark } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectUnreachedMark";
import type { LineConnectRecentCut } from "@/games/line-connect/ui/board/recent-cut";

type LineConnectFigureProps = {
  board: LineConnectBoard;
  lines: LineConnectLines;
  bastings?: LineConnectBastings;
  /** なぞっている間の切断を確定するまで、元の道筋を点線で残して見せる線。 */
  suspendedLines?: LineConnectLines;
  /** 引いていく動きを見せる切れ方。動きのときだけ見える。 */
  recentCuts?: readonly LineConnectRecentCut[];
  heldHead?: LineConnectHeldHead | null;
  leftoverCells?: readonly number[];
  /** 進めなかったマス。動きのときだけ見える印を、このマスに置く。 */
  blockedStep?: LineConnectBlockedStep | null;
  solved?: boolean;
  ref?: Ref<SVGSVGElement>;
};

const SUSPENDED_DASH_LENGTH = 0.05;
const SUSPENDED_DASH_GAP = 0.13;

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
  const ringedTips = new Set(
    loosePaths.flatMap(({ path }) =>
      path === heldLinePath ? [] : [path.at(-1)!],
    ),
  );
  const heldBasting =
    heldHead === null
      ? null
      : (orientLineConnectBastingFrom(bastings, heldHead.cell)?.toReversed() ??
        null);
  function isHeldBasting(basting: LineConnectBasting) {
    return heldBasting !== null && basting.includes(heldBasting.at(-1)!);
  }

  const refusedLine =
    blockedStep?.reason === "other-terminal" && blockedStep.cell !== null
      ? findLineConnectTerminalLine(board, blockedStep.cell)
      : null;

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <LineConnectGrid width={width} height={height} />
      {leftoverCells.map((cell) => (
        <LineConnectLeftoverMark key={cell} board={board} cell={cell} />
      ))}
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
                    .map((stretch) =>
                      describeLineConnectThread(board, stretch, {
                        // 輪の中に入る最初の1点を除き、残りの点の並びを変えない。
                        startGap: ringedTips.has(stretch[0]!)
                          ? SUSPENDED_DASH_LENGTH + SUSPENDED_DASH_GAP
                          : 0,
                        endGap: ringedTips.has(stretch.at(-1)!)
                          ? LINE_CONNECT_TIP_RING_RADIUS
                          : 0,
                      }),
                    )
                    .join("")}
                  className="stroke-play-own"
                  strokeWidth={0.05}
                  strokeDasharray={`${SUSPENDED_DASH_LENGTH} ${SUSPENDED_DASH_GAP}`}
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
          {loosePaths.map(({ line, path }) => (
            <LineConnectLooseLine
              key={path[0]}
              board={board}
              line={line}
              path={path}
              held={path === heldLinePath}
            />
          ))}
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
                solved={solved}
              />
            ),
          )}
        </g>
        {heldBasting !== null ? (
          <LineConnectBastingThread board={board} basting={heldBasting} held />
        ) : null}
      </g>
      {heldHead === null ? null : (
        <g {...{ [lineConnectFigureParts.heldHead]: heldHead.cell }}>
          <LineConnectHeldMark
            board={board}
            cell={heldHead.cell}
            line={heldHead.line}
          />
        </g>
      )}
      {board.pairs.flatMap((pair, line) =>
        pair.map((cell) => (
          <LineConnectTerminal
            key={cell}
            board={board}
            line={line}
            cell={cell}
            connected={routes[line] !== null}
            refused={line === refusedLine}
          />
        )),
      )}
      {(blockedStep?.reason === "not-adjacent" ||
        blockedStep?.reason === "stitched-line") &&
      blockedStep.cell !== null ? (
        <LineConnectUnreachedMark board={board} cell={blockedStep.cell} />
      ) : null}
    </svg>
  );
}
