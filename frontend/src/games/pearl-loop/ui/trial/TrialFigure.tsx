import { type CSSProperties, useLayoutEffect, useMemo, useRef } from "react";

import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import {
  createEmptyPearlLoopEdgeStates,
  type PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import { getPearlLoopEdgeCells } from "@/games/pearl-loop/puzzle/grid";
import { findPearlLoopOnlyLoop } from "@/games/pearl-loop/puzzle/loop";
import {
  findPearlLoopFinishedLoop,
  type PearlLoopBoardStatus,
} from "@/games/pearl-loop/puzzle/rules";
import {
  BOARD_MARGIN,
  type BoardPoint,
  getCellCenter,
  getEdgeCenter,
} from "@/games/pearl-loop/ui/board/board-geometry";
import {
  getThreadPath,
  listThreadTrails,
  THREAD_CORNER_REACH,
  type ThreadTrail,
} from "@/games/pearl-loop/ui/board/thread-path";
import { easeInOut, mixPoints } from "@/games/pearl-loop/ui/trial/ring-shape";
import type {
  TrialLoop,
  TrialWorld,
} from "@/games/pearl-loop/ui/trial/trial-world";
import { useThreadGrowth } from "@/games/pearl-loop/ui/trial/use-thread-growth";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

import "@/games/pearl-loop/ui/trial/trial-worlds.css";

type TrialFigureProps = {
  world: TrialWorld;
  board: PearlLoopBoard;
  edgeStates: PearlLoopEdgeStates;
  erasingEdges: readonly number[];
  status: PearlLoopBoardStatus;
  clearing: boolean;
  /** 完成の動きが終わったか、飛ばされて、最後の姿を見せる。 */
  settled: boolean;
  highlightedEdge: number | null;
  focusedCell: number | null;
  onClearAnimationComplete: () => void;
};

/** マスの一辺を 1 とした寸法。 */
const TRAY_CORNER_RADIUS = 0.16;
const GRID_WIDTH = 0.025;
const THREAD_WIDTH = 0.1;
const PEARL_RADIUS = 0.36;
/** 糸が真珠の縁から入り、ここまで見えて中へ隠れる。 */
const PEARL_CORE_RADIUS = 0.25;
const PEARL_SHINE_PATH = "M-0.2175 -0.1014A0.24 0.24 0 0 1 -0.1014 -0.2175";
const PEARL_SHINE_WIDTH = 0.065;
const RIM_WIDTH = 0.06;
const CROSS_REACH = 0.08;
const CROSS_WIDTH = 0.045;
const ERASE_VEIL_WIDTH = 0.16;
const ERASE_VEIL_REACH = 0.2;
const FOCUS_INSET = 0.05;
const RESHAPED_CORNER_REACH = 0.5;

const REDUCED_MOTION_CLEAR_HOLD_MS = 2_000;
const TIDE_RISE_MS = 1_000;
/** 最後の1本が伸び終えてから、輪の形を動かす。 */
const RESHAPE_DELAY_MS = 200;

function getGridPath(
  { columns, rows }: PearlLoopBoard,
  outlined: boolean,
): string {
  const verticals = Array.from(
    { length: columns - 1 },
    (_, index) => `M${index + 1} 0V${rows}`,
  );
  const horizontals = Array.from(
    { length: rows - 1 },
    (_, index) => `M0 ${index + 1}H${columns}`,
  );
  const outline = outlined ? [`M0 0H${columns}V${rows}H0Z`] : [];
  return [...verticals, ...horizontals, ...outline].join("");
}

export function TrialFigure({
  world: { colors, finale },
  board,
  edgeStates,
  erasingEdges,
  status,
  clearing,
  settled,
  highlightedEdge,
  focusedCell,
  onClearAnimationComplete,
}: TrialFigureProps) {
  const figureRef = useRef<SVGSVGElement>(null);
  const { columns, rows } = board;
  const trails = useMemo(
    () => listThreadTrails(board, edgeStates),
    [board, edgeStates],
  );
  const loop = useMemo((): TrialLoop | null => {
    const cells = clearing ? findPearlLoopOnlyLoop(board, edgeStates) : null;
    return (
      cells && {
        board,
        cells,
        points: cells.map((cell) => getCellCenter(board, cell)),
      }
    );
  }, [board, clearing, edgeStates]);
  useThreadGrowth(figureRef, board, edgeStates, trails, settled);

  // 結果の画面が今の姿を切り取るより先に、完成の姿を描き終える。
  useLayoutEffect(() => {
    const figure = figureRef.current;
    if (loop === null || figure === null) {
      return;
    }
    const target = figure;
    const { cells, points: restingPoints } = loop;
    const { reshape, durationMs } = finale;
    const reshapedPoints = reshape?.getPoints(loop) ?? restingPoints;

    function drawAt(ratio: number) {
      if (reshape === undefined) {
        return;
      }
      const points = mixPoints(restingPoints, reshapedPoints, ratio);
      const cornerReach =
        THREAD_CORNER_REACH +
        (RESHAPED_CORNER_REACH - THREAD_CORNER_REACH) * ratio;
      for (const line of target.querySelectorAll("[data-line]")) {
        line.setAttribute("d", getThreadPath(points, true, cornerReach));
      }
      for (const [order, cell] of cells.entries()) {
        const from = restingPoints[order] ?? { x: 0, y: 0 };
        const to = points[order] ?? from;
        for (const part of target.querySelectorAll(`[data-pearl="${cell}"]`)) {
          part.setAttribute(
            "transform",
            `translate(${to.x - from.x} ${to.y - from.y})`,
          );
        }
      }
    }

    function restore() {
      drawAt(0);
    }

    if (settled) {
      drawAt(1);
      for (const animation of target.getAnimations?.({ subtree: true }) ?? []) {
        animation.finish();
      }
      return restore;
    }

    const reduced = prefersReducedMotion();
    const timer = window.setTimeout(
      onClearAnimationComplete,
      reduced ? REDUCED_MOTION_CLEAR_HOLD_MS : durationMs,
    );
    const startedAt = performance.now();
    let frame = 0;

    function advance(now: number) {
      const ratio =
        (now - startedAt - RESHAPE_DELAY_MS) / (reshape?.durationMs ?? 1);
      if (ratio > 0) {
        drawAt(easeInOut(ratio));
      }
      if (ratio < 1) {
        frame = requestAnimationFrame(advance);
      }
    }

    if (reduced) {
      drawAt(1);
    } else if (reshape !== undefined) {
      frame = requestAnimationFrame(advance);
    }
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      restore();
    };
  }, [finale, loop, onClearAnimationComplete, settled]);

  const finishedLoopCells = new Set(findPearlLoopFinishedLoop(status));
  const waitsForLooseThread = finishedLoopCells.size > 0;
  // 輪の外に糸が残っているだけの輪は、全部の真珠を通っているので赤くしない。
  const violatedLoopCells = new Set(
    status.prematureLoops.flatMap(({ cells, reason }) =>
      reason === "missed-pearl" ? cells : [],
    ),
  );
  const violatedCells = [
    ...status.branchingCells,
    ...status.pearlStates.flatMap((state, cell) =>
      state === "broken" ? [cell] : [],
    ),
  ];
  const highlightedState =
    highlightedEdge === null ? null : (edgeStates[highlightedEdge] ?? null);
  const erasingTrails = listThreadTrails(
    board,
    erasingEdges.reduce(
      (states, edge) => states.with(edge, "thread"),
      createEmptyPearlLoopEdgeStates(board),
    ),
  );
  const pearls = board.pearls.flatMap((pearl, cell) =>
    pearl === null
      ? []
      : [
          {
            cell,
            center: getCellCenter(board, cell),
            color: pearl === "white" ? colors.whitePearl : colors.blackPearl,
            satisfied: status.pearlStates[cell] === "satisfied",
          },
        ],
  );

  function isLoose({ cells: [start] }: ThreadTrail): boolean {
    return (
      waitsForLooseThread &&
      start !== undefined &&
      !finishedLoopCells.has(start)
    );
  }

  function getThreadColor(cell: number | undefined): string {
    return cell !== undefined && violatedLoopCells.has(cell)
      ? colors.violation
      : colors.thread;
  }

  function renderTrail(trail: ThreadTrail) {
    const { cells, closed } = trail;
    return (
      <g key={cells.join(" ")} data-thread={cells.join(" ")}>
        <path
          data-line
          d={getThreadPath(
            cells.map((cell) => getCellCenter(board, cell)),
            closed,
          )}
          stroke={getThreadColor(closed ? cells[0] : undefined)}
          strokeWidth={THREAD_WIDTH}
          strokeLinecap="round"
          fill="none"
        />
      </g>
    );
  }

  function getTideStyle(cell: number): CSSProperties {
    const height = 1 - Math.floor(cell / columns) / (rows - 1);
    return {
      "--tide-from": colors.thread,
      "--tide-to": finale.tideColor,
      "--tide-delay": `${height * TIDE_RISE_MS}ms`,
    } as CSSProperties;
  }

  /** 1マスの中を通る糸ごとに分けて、下の行から順に色を変える。 */
  function renderTide({ cells, points }: TrialLoop) {
    return cells.map(function renderPassage(cell, order) {
      const center = points[order] ?? { x: 0, y: 0 };
      const before = points.at(order - 1) ?? center;
      const after = points[(order + 1) % points.length] ?? center;
      const [entrance = center, exit = center] = mixPoints(
        [center, center],
        [before, after],
        0.5,
      );
      return (
        <path
          key={cell}
          d={getThreadPath(
            [entrance, center, exit],
            false,
            THREAD_CORNER_REACH * 2,
          )}
          strokeWidth={THREAD_WIDTH}
          strokeLinecap="round"
          fill="none"
          className="trial-tide"
          style={getTideStyle(cell)}
        />
      );
    });
  }

  function renderCross(edge: number) {
    const { x, y } = getEdgeCenter(board, edge);
    const side = CROSS_REACH * 2;
    return (
      <path
        key={getPearlLoopEdgeCells(board, edge).join("-")}
        d={`M${x - CROSS_REACH} ${y - CROSS_REACH}l${side} ${side}m0 ${-side}l${-side} ${side}`}
        stroke={colors.thread}
        strokeWidth={CROSS_WIDTH}
        strokeLinecap="round"
        fill="none"
      />
    );
  }

  /** 押すと消えることを、消える所を薄くして示す。 */
  function renderEraseVeil(edge: number) {
    const [from, to] = getPearlLoopEdgeCells(board, edge).map((cell) =>
      getCellCenter(board, cell),
    ) as [BoardPoint, BoardPoint];
    const { x, y } = getEdgeCenter(board, edge);
    const alongX = (to.x - from.x) * ERASE_VEIL_REACH;
    const alongY = (to.y - from.y) * ERASE_VEIL_REACH;
    return (
      <line
        x1={x - alongX}
        y1={y - alongY}
        x2={x + alongX}
        y2={y + alongY}
        stroke={colors.tray ?? colors.ground}
        strokeWidth={ERASE_VEIL_WIDTH}
        opacity={0.6}
      />
    );
  }

  return (
    <svg
      ref={figureRef}
      aria-hidden="true"
      viewBox={`${-BOARD_MARGIN} ${-BOARD_MARGIN} ${columns + BOARD_MARGIN * 2} ${rows + BOARD_MARGIN * 2}`}
      className="block size-full"
    >
      {colors.tray !== null && (
        <rect
          x={-BOARD_MARGIN}
          y={-BOARD_MARGIN}
          width={columns + BOARD_MARGIN * 2}
          height={rows + BOARD_MARGIN * 2}
          rx={TRAY_CORNER_RADIUS}
          fill={colors.tray}
        />
      )}
      <path
        d={getGridPath(board, colors.tray === null)}
        stroke={colors.grid}
        strokeWidth={GRID_WIDTH}
        strokeLinejoin="round"
        fill="none"
        className={cn(clearing && finale.clearsGrid && "trial-leaving")}
      />
      {/* 残った糸へ目が行くよう、でき上がった輪の側を退かせる。 */}
      <g className={cn(waitsForLooseThread && !clearing && "opacity-40")}>
        {violatedCells.map((cell) => (
          <rect
            key={cell}
            x={cell % columns}
            y={Math.floor(cell / columns)}
            width={1}
            height={1}
            fill={colors.violation}
          />
        ))}
        {pearls.map(({ cell, center, color, satisfied }) => (
          <g key={cell} data-pearl={cell}>
            {satisfied && (
              <circle
                cx={center.x}
                cy={center.y}
                r={PEARL_RADIUS + RIM_WIDTH / 2}
                stroke={getThreadColor(cell)}
                strokeWidth={RIM_WIDTH}
                fill="none"
                className={cn(
                  clearing && !finale.keepsRims && "trial-leaving",
                  clearing && finale.tideColor && "trial-tide",
                )}
                style={getTideStyle(cell)}
              />
            )}
            <circle cx={center.x} cy={center.y} r={PEARL_RADIUS} fill={color} />
          </g>
        ))}
        <g opacity={0.4}>{erasingTrails.map(renderTrail)}</g>
        {trails.filter((trail) => !isLoose(trail)).map(renderTrail)}
        {loop && finale.tideColor && renderTide(loop)}
        {highlightedEdge !== null &&
          highlightedState === "thread" &&
          renderEraseVeil(highlightedEdge)}
        {pearls.map(({ cell, center, color }) => (
          <g key={cell} data-pearl={cell}>
            <g transform={`translate(${center.x} ${center.y})`}>
              <circle r={PEARL_CORE_RADIUS} fill={color} />
              <path
                d={PEARL_SHINE_PATH}
                stroke={colors.shine}
                strokeWidth={PEARL_SHINE_WIDTH}
                strokeLinecap="round"
                fill="none"
              />
            </g>
          </g>
        ))}
        {highlightedEdge !== null && highlightedState === null && (
          <g opacity={0.45}>{renderCross(highlightedEdge)}</g>
        )}
        {!clearing &&
          edgeStates.map((state, edge) =>
            state === "cross" ? renderCross(edge) : null,
          )}
        {highlightedEdge !== null &&
          highlightedState === "cross" &&
          renderEraseVeil(highlightedEdge)}
        {loop && finale.renderOver?.(loop)}
      </g>
      {trails.filter(isLoose).map(renderTrail)}
      {focusedCell !== null && (
        <rect
          x={(focusedCell % columns) + FOCUS_INSET}
          y={Math.floor(focusedCell / columns) + FOCUS_INSET}
          width={1 - FOCUS_INSET * 2}
          height={1 - FOCUS_INSET * 2}
          rx={0.12}
          strokeWidth={0.05}
          className="fill-none stroke-ring"
        />
      )}
    </svg>
  );
}
