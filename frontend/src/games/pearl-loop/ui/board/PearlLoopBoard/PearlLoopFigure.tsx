import { useLayoutEffect, useMemo, useRef } from "react";

import { playFigureProportions } from "@/components/play-figure-proportions";
import { playPartStyles } from "@/components/play-part-styles";
import type {
  PearlLoopBoard,
  PearlLoopPearl,
} from "@/games/pearl-loop/puzzle/board";
import type {
  PearlLoopEdgeState,
  PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import { getPearlLoopEdgeCells } from "@/games/pearl-loop/puzzle/grid";
import { findPearlLoopOnlyLoop } from "@/games/pearl-loop/puzzle/loop";
import {
  findPearlLoopFinishedLoop,
  type PearlLoopBoardStatus,
} from "@/games/pearl-loop/puzzle/rules";
import {
  BOARD_MARGIN,
  getCellCenter,
  getEdgeCenter,
  PEARL_RADIUS,
} from "@/games/pearl-loop/ui/board/board-geometry";
import { useChangeResponse } from "@/games/pearl-loop/ui/board/PearlLoopBoard/use-change-response";
import { useSettledLoops } from "@/games/pearl-loop/ui/board/PearlLoopBoard/use-settled-loops";
import { useThreadErased } from "@/games/pearl-loop/ui/board/PearlLoopBoard/use-thread-erased";
import { useThreadGrowth } from "@/games/pearl-loop/ui/board/PearlLoopBoard/use-thread-growth";
import { playPearlClear } from "@/games/pearl-loop/ui/board/play-pearl-clear";
import {
  rimTimingClassName,
  stateMarkTimingClassName,
} from "@/games/pearl-loop/ui/board/state-mark-timing";
import {
  getLink,
  getThreadPath,
  listThreadTrails,
  type ThreadTrail,
} from "@/games/pearl-loop/ui/board/thread-path";
import {
  pearlColors,
  recedeIntoGround,
} from "@/games/pearl-loop/ui/pearl-colors";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * - `clearing`: 完成した輪と真珠だけを残す、クリア演出の途中
 * - `finished-loop`: 答えの輪を、マスの点と縁取りを残したまま見せる姿
 * - `completed`: 演出を終えた、輪と真珠だけの姿
 */
export type PearlLoopBoardStage =
  | "playing"
  | "clearing"
  | "finished-loop"
  | "completed";

/** 今のマウスの位置で操作を終えると、`edge` の境目が `state` になること。 */
export type PearlLoopEdgePreview = { edge: number; state: PearlLoopEdgeState };

type PearlLoopFigureProps = {
  board: PearlLoopBoard;
  edgeStates: PearlLoopEdgeStates;
  status: PearlLoopBoardStatus;
  stage: PearlLoopBoardStage;
  preview: PearlLoopEdgePreview | null;
  focusedCell: number | null;
  onClearAnimationComplete: () => void;
};

/** マスの一辺を 1 とした寸法。 */
const THREAD_WIDTH = playFigureProportions.drawnLineWidth;
const PEARL_SHINE_PATH = "M-0.145 -0.067A0.16 0.16 0 0 1 -0.067 -0.145";
const PEARL_SHINE_WIDTH = 0.04;
/** 黒い真珠の縁取りも1本の輪に見えるよう、真珠との間に背景をのぞかせる。 */
const rims = {
  satisfied: { radius: 0.302, width: 0.05 },
  /** 決まりに合った縁取りと明るさが近いので、太さでも見分けられるようにする。 */
  broken: { radius: 0.3075, width: 0.065 },
} as const;
const BRANCHING_DOT_RADIUS = 0.15;
/** 隣り合う真珠の赤い縁取りにも触れない長さ。 */
const CROSS_REACH = 0.07;
/** 押すと消える物を、残して見せる濃さ。糸は、代わりに付く×が見えるよう、×より薄くする。 */
const LEAVING_THREAD_OPACITY = 0.2;
const LEAVING_CROSS_OPACITY = 0.4;
/** 押すと出る物を、先に見せる濃さ。 */
const ARRIVING_THREAD_OPACITY = 0.4;
const ARRIVING_CROSS_OPACITY = 0.45;
/** 薄く残した糸に重なっても見える濃さ。 */
const ARRIVING_CROSS_ON_THREAD_OPACITY = 0.8;
const ERASE_VEIL_REACH = 0.2;
/** 真珠の縁に掛からない長さ。 */
const ERASE_VEIL_REACH_TO_PEARL = 0.15;
const FOCUS_INSET = 0.05;
const FOCUS_WIDTH = 0.05;
const THREAD_COLOR = "var(--play-own-color)";
const CROSS_COLOR = "var(--play-mark)";
const CELL_DOT_COLOR = "var(--play-dot)";
const VIOLATION_COLOR = "var(--play-wrong)";

const pearlAppearances = {
  white: {
    fill: "white-pearl",
    shine: "white-pearl-shine",
    recededPercent: 45,
  },
  black: {
    fill: "black-pearl",
    shine: "black-pearl-shine",
    // 残った糸より弱く見える濃さ。
    recededPercent: 35,
  },
} as const satisfies Record<PearlLoopPearl, object>;

function listLoopLinks(loops: readonly (readonly number[])[]): Set<string> {
  return new Set(
    loops.flatMap((cells) =>
      cells.map((cell, index) =>
        getLink(cell, cells[(index + 1) % cells.length] ?? cell),
      ),
    ),
  );
}

export function PearlLoopFigure({
  board,
  edgeStates,
  status,
  stage,
  preview,
  focusedCell,
  onClearAnimationComplete,
}: PearlLoopFigureProps) {
  const figureRef = useRef<SVGSVGElement>(null);
  const { columns, rows } = board;
  const clearing = stage === "clearing";
  const settled = stage === "completed" || (clearing && prefersReducedMotion());
  const loopCells = useMemo(
    () =>
      clearing || settled
        ? (findPearlLoopOnlyLoop(board, edgeStates) ?? [])
        : [],
    [board, clearing, edgeStates, settled],
  );
  const trails = useMemo(
    () => listThreadTrails(board, edgeStates),
    [board, edgeStates],
  );
  const lastDrawnRef = useThreadGrowth(
    figureRef,
    board,
    edgeStates,
    trails,
    settled,
  );
  useChangeResponse(figureRef, { board, edgeStates });

  useLayoutEffect(() => {
    if (!clearing || figureRef.current === null) {
      return;
    }
    return playPearlClear(figureRef.current, {
      board,
      loopCells,
      lastDrawn: lastDrawnRef.current,
      onFinished: onClearAnimationComplete,
    });
  }, [board, clearing, lastDrawnRef, loopCells, onClearAnimationComplete]);

  const threadErased = useThreadErased(edgeStates);
  const shownThreads = { board, edgeStates, threadErased };
  const finishedLoop = findPearlLoopFinishedLoop(status);
  const finishedLinks = listLoopLinks(
    useSettledLoops(finishedLoop === null ? [] : [finishedLoop], shownThreads),
  );
  // 残った糸へ目が行くよう、でき上がった輪の側を退かせる。
  const loopReceded = finishedLinks.size > 0;
  const violatedLinks = listLoopLinks(
    useSettledLoops(
      // 輪の外に糸が残っているだけの輪は、全部の真珠を通っているので赤くしない。
      status.prematureLoops.flatMap(({ cells, reason }) =>
        reason === "missed-pearl" ? [cells] : [],
      ),
      shownThreads,
    ),
  );
  const previewedState =
    preview === null ? null : (edgeStates[preview.edge] ?? null);
  const changing = preview !== null && preview.state !== previewedState;
  const arrivingState = changing ? preview.state : null;
  const leavingState = changing ? previewedState : null;
  const threadedCells = new Set(trails.flatMap(({ cells }) => cells));
  const branchingCells = new Set(status.branchingCells);
  const recededThreadColor = recedeIntoGround(THREAD_COLOR, 40);
  const pearls = board.pearls.flatMap((pearl, cell) => {
    if (pearl === null) {
      return [];
    }
    const { fill, shine, recededPercent } = pearlAppearances[pearl];
    return [
      {
        cell,
        ...getCellCenter(board, cell),
        state: status.pearlStates[cell] ?? "pending",
        fill: loopReceded
          ? recedeIntoGround(pearlColors[fill], recededPercent)
          : pearlColors[fill],
        shine: loopReceded
          ? recedeIntoGround(pearlColors[shine], recededPercent)
          : pearlColors[shine],
      },
    ];
  });

  function getTrailPath({ cells, closed }: ThreadTrail): string {
    return getThreadPath(
      cells.map((cell) => getCellCenter(board, cell)),
      closed,
    );
  }

  function renderTrail(trail: ThreadTrail) {
    // 糸は枝分かれで区切ってあるので、始めの1本が輪の糸なら、残りも輪の糸である。
    const [start = -1, next = -1] = trail.cells;
    const link = getLink(start, next);
    const violated = violatedLinks.has(link);
    const loose = loopReceded && !finishedLinks.has(link);
    const cells = trail.cells.join(" ");
    return (
      <g
        key={cells}
        data-thread={cells}
        data-violated={violated || undefined}
        data-loose={loose || undefined}
        stroke={
          violated
            ? VIOLATION_COLOR
            : loopReceded && !loose
              ? recededThreadColor
              : THREAD_COLOR
        }
      >
        <path data-line d={getTrailPath(trail)} />
      </g>
    );
  }

  function renderRim(
    { cell, x, y, state }: (typeof pearls)[number],
    rimState: keyof typeof rims,
  ) {
    const { radius, width } = rims[rimState];
    const shown = state === rimState;
    // 糸を足して外れる合った縁取りは、赤が出るまで残す。仕上がった盤面では、× へ進む途中ではないので待たない。
    const waiting =
      stage === "playing" &&
      (shown || (rimState === "satisfied" && !threadErased));
    return (
      <circle
        key={rimState}
        data-rim={shown ? cell : undefined}
        data-marked={waiting ? "" : undefined}
        data-clear-fade={shown || undefined}
        cx={x}
        cy={y}
        r={radius}
        stroke={
          rimState === "broken"
            ? VIOLATION_COLOR
            : loopReceded
              ? recededThreadColor
              : THREAD_COLOR
        }
        strokeWidth={width}
        fill="none"
        className={cn(
          "origin-center [transform-box:fill-box]",
          rimTimingClassName,
          shown ? "opacity-100" : "opacity-0 motion-safe:scale-[0.79]",
        )}
      />
    );
  }

  function renderCross(edge: number, arriving: boolean) {
    const { x, y } = getEdgeCenter(board, edge);
    const erasing =
      !arriving && leavingState === "cross" && edge === preview?.edge;
    return (
      <path
        key={edge}
        data-cross={arriving ? undefined : edge}
        data-cross-preview={arriving ? edge : undefined}
        data-erase-preview={erasing ? edge : undefined}
        d={`M${x - CROSS_REACH} ${y - CROSS_REACH}L${x + CROSS_REACH} ${y + CROSS_REACH}M${x + CROSS_REACH} ${y - CROSS_REACH}L${x - CROSS_REACH} ${y + CROSS_REACH}`}
        className={playPartStyles.mark}
        style={
          loopReceded
            ? { stroke: recedeIntoGround(CROSS_COLOR, 40) }
            : undefined
        }
        strokeLinecap="round"
        opacity={
          arriving
            ? leavingState === "thread"
              ? ARRIVING_CROSS_ON_THREAD_OPACITY
              : ARRIVING_CROSS_OPACITY
            : erasing
              ? LEAVING_CROSS_OPACITY
              : undefined
        }
      />
    );
  }

  /** 押すと消えることを、消える所の糸を薄くして示す。糸の外へははみ出させない。 */
  function renderEraseVeil(edge: number) {
    const center = getEdgeCenter(board, edge);
    const [from = center, to = center] = getPearlLoopEdgeCells(board, edge).map(
      (cell) => {
        const { x, y } = getCellCenter(board, cell);
        const reach =
          board.pearls[cell] === null
            ? ERASE_VEIL_REACH
            : ERASE_VEIL_REACH_TO_PEARL;
        return {
          x: center.x + (x - center.x) * 2 * reach,
          y: center.y + (y - center.y) * 2 * reach,
        };
      },
    );
    return (
      <line
        data-erase-preview={edge}
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        strokeWidth={THREAD_WIDTH}
        opacity={1 - LEAVING_THREAD_OPACITY}
        className="stroke-play-ground"
      />
    );
  }

  return (
    <svg
      ref={figureRef}
      data-completed={settled || undefined}
      aria-hidden="true"
      viewBox={`${-BOARD_MARGIN} ${-BOARD_MARGIN} ${columns + BOARD_MARGIN * 2} ${rows + BOARD_MARGIN * 2}`}
      className="block size-full"
    >
      {!settled && (
        <g
          data-clear-fade
          fill={
            loopReceded ? recedeIntoGround(CELL_DOT_COLOR, 40) : CELL_DOT_COLOR
          }
        >
          {board.pearls.map((pearl, cell) => {
            if (pearl !== null || threadedCells.has(cell)) {
              return null;
            }
            const { x, y } = getCellCenter(board, cell);
            return (
              <circle
                key={`${x} ${y}`}
                data-cell-dot={cell}
                cx={x}
                cy={y}
                r={playFigureProportions.dotRadius}
              />
            );
          })}
        </g>
      )}
      <g strokeWidth={THREAD_WIDTH} strokeLinecap="square" fill="none">
        <g data-vanishing stroke={THREAD_COLOR} />
        {preview !== null && arrivingState === "thread" && (
          <path
            data-thread-preview={preview.edge}
            d={getTrailPath({
              cells: getPearlLoopEdgeCells(board, preview.edge),
              closed: false,
            })}
            stroke={THREAD_COLOR}
            opacity={ARRIVING_THREAD_OPACITY}
          />
        )}
        {trails.map(renderTrail)}
        {loopCells.length > 0 && (
          <path
            data-loop-light
            d={getTrailPath({ cells: loopCells, closed: true })}
            pathLength={1}
            strokeWidth={playFigureProportions.solvedLightWidth}
            strokeLinecap="butt"
            className="stroke-play-touch"
          />
        )}
      </g>
      {preview !== null &&
        leavingState === "thread" &&
        renderEraseVeil(preview.edge)}
      {/* 真珠の上の枝分かれは、赤い縁取りが示す。 */}
      {board.pearls.map(function renderBranchingDot(pearl, cell) {
        if (pearl !== null) {
          return null;
        }
        const { x, y } = getCellCenter(board, cell);
        const branching = branchingCells.has(cell);
        return (
          <circle
            key={`${x} ${y}`}
            data-branching={branching ? cell : undefined}
            data-marked={branching ? "" : undefined}
            cx={x}
            cy={y}
            r={BRANCHING_DOT_RADIUS}
            fill={VIOLATION_COLOR}
            className={cn(
              stateMarkTimingClassName,
              branching ? "opacity-100" : "opacity-0",
            )}
          />
        );
      })}
      {pearls.map((pearl) => (
        <g
          key={pearl.cell}
          data-pearl={pearl.cell}
          data-pearl-state={pearl.state}
          className="origin-center [transform-box:fill-box]"
        >
          {!settled && [
            renderRim(pearl, "satisfied"),
            renderRim(pearl, "broken"),
          ]}
          <circle
            cx={pearl.x}
            cy={pearl.y}
            r={PEARL_RADIUS}
            fill={pearl.fill}
          />
          <path
            d={PEARL_SHINE_PATH}
            transform={`translate(${pearl.x} ${pearl.y})`}
            stroke={pearl.shine}
            strokeWidth={PEARL_SHINE_WIDTH}
            strokeLinecap="round"
            fill="none"
          />
        </g>
      ))}
      {preview !== null &&
        arrivingState === "cross" &&
        renderCross(preview.edge, true)}
      {!settled && stage !== "finished-loop" && (
        <g data-clear-fade>
          {edgeStates.map((state, edge) =>
            state === "cross" ? renderCross(edge, false) : null,
          )}
        </g>
      )}
      {focusedCell !== null && (
        <rect
          data-focused-cell={focusedCell}
          x={(focusedCell % columns) + FOCUS_INSET}
          y={Math.floor(focusedCell / columns) + FOCUS_INSET}
          width={1 - FOCUS_INSET * 2}
          height={1 - FOCUS_INSET * 2}
          rx={0.12}
          stroke={pearlColors.focus}
          strokeWidth={FOCUS_WIDTH}
          fill="none"
        />
      )}
    </svg>
  );
}
