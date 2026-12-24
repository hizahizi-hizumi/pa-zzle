import { useLayoutEffect, useMemo, useRef } from "react";

import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import {
  createEmptyPearlLoopEdgeStates,
  type PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import {
  getPearlLoopEdgeCells,
  getPearlLoopNeighborCell,
} from "@/games/pearl-loop/puzzle/grid";
import {
  findPearlLoopOnlyLoop,
  listPearlLoopThreadDirections,
} from "@/games/pearl-loop/puzzle/loop";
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
  type ThreadTrail,
} from "@/games/pearl-loop/ui/board/thread-path";
import { TrialPearlMark } from "@/games/pearl-loop/ui/trial/TrialFigure/TrialPearlMark";
import type {
  TrialLoop,
  TrialPearl,
  TrialWorld,
} from "@/games/pearl-loop/ui/trial/trial-world";
import { useThreadGrowth } from "@/games/pearl-loop/ui/trial/use-thread-growth";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

import "@/games/pearl-loop/ui/board/pearl-loop-board.css";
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

const REDUCED_MOTION_CLEAR_HOLD_MS = 2_000;
const ERASE_VEIL_WIDTH = 0.2;
const ERASE_VEIL_REACH = 0.24;
const FOCUS_INSET = 0.05;

export function TrialFigure({
  world,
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
  const { finale } = world;
  // 模様の粒が多いので、世界が変わるまで同じ要素を渡し、引くたびに比べ直さない。
  const defs = useMemo(() => <defs>{world.renderDefs()}</defs>, [world]);
  const trails = useMemo(
    () => listThreadTrails(board, edgeStates),
    [board, edgeStates],
  );
  const loop = useMemo((): TrialLoop | null => {
    const cells = clearing ? findPearlLoopOnlyLoop(board, edgeStates) : null;
    if (cells === null) {
      return null;
    }
    const points = cells.map((cell) => getCellCenter(board, cell));
    return { board, cells, points, path: getThreadPath(points, true) };
  }, [board, clearing, edgeStates]);
  useThreadGrowth(figureRef, board, edgeStates, trails, {
    sway: world.threadSway,
    tipReach: world.tipReach,
    settled,
  });

  // 結果の画面が今の姿を切り取るより先に、完成の姿を描き終える。
  useLayoutEffect(() => {
    const figure = figureRef.current;
    if (loop === null || figure === null) {
      return;
    }
    const target = figure;
    const { cells, points: restingPoints, path: restingPath } = loop;
    const getMotion = finale.createMotion?.(loop);

    function drawLoop(points: readonly BoardPoint[], path: string) {
      for (const line of target.querySelectorAll("[data-line]")) {
        line.setAttribute("d", path);
      }
      for (const [order, cell] of cells.entries()) {
        const from = restingPoints[order] ?? { x: 0, y: 0 };
        const to = points[order] ?? from;
        target
          .querySelector(`[data-pearl="${cell}"]`)
          ?.setAttribute(
            "transform",
            `translate(${to.x - from.x} ${to.y - from.y})`,
          );
      }
    }

    function drawAt(elapsedMs: number) {
      const motion = getMotion?.(elapsedMs);
      if (motion !== undefined && motion.points !== restingPoints) {
        drawLoop(
          motion.points,
          getThreadPath(motion.points, true, motion.cornerReach),
        );
      }
    }

    function restore() {
      if (getMotion !== undefined) {
        drawLoop(restingPoints, restingPath);
      }
    }

    if (settled) {
      drawAt(finale.durationMs);
      for (const animation of target
        .closest("section")
        ?.getAnimations?.({ subtree: true }) ?? []) {
        animation.finish();
      }
      return restore;
    }

    const reduced = prefersReducedMotion();
    const timer = window.setTimeout(
      onClearAnimationComplete,
      reduced ? REDUCED_MOTION_CLEAR_HOLD_MS : finale.durationMs,
    );
    const startedAt = performance.now();
    let frame = 0;

    function advance(now: number) {
      drawAt(now - startedAt);
      frame = requestAnimationFrame(advance);
    }

    if (reduced) {
      drawAt(finale.durationMs);
    } else if (getMotion !== undefined) {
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
  const highlightedState =
    highlightedEdge === null ? null : (edgeStates[highlightedEdge] ?? null);
  const erasingTrails = listThreadTrails(
    board,
    erasingEdges.reduce(
      (states, edge) => states.with(edge, "thread"),
      createEmptyPearlLoopEdgeStates(board),
    ),
  );
  const pearls = board.pearls.flatMap(
    function placePearl(pearl, cell): TrialPearl[] {
      if (pearl === null) {
        return [];
      }
      const center = getCellCenter(board, cell);
      const directions = listPearlLoopThreadDirections(
        board,
        edgeStates,
        cell,
      ).flatMap(function toUnit(direction): BoardPoint[] {
        const neighbor = getPearlLoopNeighborCell(board, cell, direction);
        if (neighbor === null) {
          return [];
        }
        const { x, y } = getCellCenter(board, neighbor);
        return [{ x: x - center.x, y: y - center.y }];
      });
      const state = status.pearlStates[cell] ?? "pending";
      const violated = violatedLoopCells.has(cell);
      return [{ cell, pearl, center, state, directions, violated }];
    },
  );

  function isLoose({ cells: [start] }: ThreadTrail): boolean {
    return (
      waitsForLooseThread &&
      start !== undefined &&
      !finishedLoopCells.has(start)
    );
  }

  function getTrailPath({ cells, closed }: ThreadTrail): string {
    return getThreadPath(
      cells.map((cell) => getCellCenter(board, cell)),
      closed,
    );
  }

  function renderTrail(trail: ThreadTrail) {
    const loose = isLoose(trail);
    const violated =
      trail.closed && violatedLoopCells.has(trail.cells[0] ?? -1);
    return (
      <g
        key={trail.cells.join(" ")}
        data-thread={trail.cells.join(" ")}
        className={cn(loose && "pearl-loop-loose-thread")}
      >
        {world.renderThread(getTrailPath(trail), violated)}
      </g>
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
        stroke={world.veilColor}
        strokeWidth={ERASE_VEIL_WIDTH}
        opacity={0.62}
      />
    );
  }

  return (
    <svg
      ref={figureRef}
      aria-hidden="true"
      viewBox={`${-BOARD_MARGIN} ${-BOARD_MARGIN} ${columns + BOARD_MARGIN * 2} ${rows + BOARD_MARGIN * 2}`}
      className="relative block size-full overflow-visible"
      data-finale={loop === null ? undefined : ""}
    >
      {defs}
      <g className={cn(waitsForLooseThread && "opacity-40")}>
        {erasingTrails.map((trail) => (
          <g key={trail.cells.join(" ")}>
            {world.renderErasing(getTrailPath(trail))}
          </g>
        ))}
        {loop && finale.renderUnder?.(loop)}
        {trails.filter((trail) => !isLoose(trail)).map(renderTrail)}
        {loop && finale.renderOnThread?.(loop)}
        <g data-wake opacity={0}>
          {world.renderWake()}
        </g>
        {highlightedEdge !== null &&
          highlightedState === "thread" &&
          renderEraseVeil(highlightedEdge)}
        {status.branchingCells.map((cell) => (
          <g key={cell}>{world.renderKnot(getCellCenter(board, cell))}</g>
        ))}
        {pearls.map((pearl) => (
          <TrialPearlMark key={pearl.cell} world={world} pearl={pearl} />
        ))}
        {highlightedEdge !== null && highlightedState === null && (
          <g opacity={0.45}>
            {world.renderCross(getEdgeCenter(board, highlightedEdge))}
          </g>
        )}
        {!clearing &&
          edgeStates.map((state, edge) =>
            state === "cross" ? (
              <g key={getPearlLoopEdgeCells(board, edge).join("-")}>
                {world.renderCross(getEdgeCenter(board, edge))}
              </g>
            ) : null,
          )}
        {highlightedEdge !== null &&
          highlightedState === "cross" &&
          renderEraseVeil(highlightedEdge)}
        <g data-tip opacity={0}>
          {world.renderTip()}
        </g>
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
