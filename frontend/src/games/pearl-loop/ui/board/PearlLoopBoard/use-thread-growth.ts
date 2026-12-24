import { type RefObject, useLayoutEffect, useRef } from "react";

import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { getPearlLoopEdgeCells } from "@/games/pearl-loop/puzzle/grid";
import { listPearlLoopThreadDirections } from "@/games/pearl-loop/puzzle/loop";
import {
  BOARD_MARGIN,
  type BoardPoint,
  getCellCenter,
} from "@/games/pearl-loop/ui/board/board-geometry";
import type { LastDrawnLink } from "@/games/pearl-loop/ui/board/constellation-clear";
import {
  getGrowingPath,
  orderDrawnCells,
  type ThreadGrowth,
} from "@/games/pearl-loop/ui/board/thread-growth";
import {
  getThreadPath,
  type ThreadTrail,
} from "@/games/pearl-loop/ui/board/thread-path";
import { prefersReducedMotion } from "@/lib/motion";

/** 糸の先が、着くマスとの差をこの時間ごとに約 1/3 へ縮める。1本なら約 150ms で着く。 */
const CHASE_MS = 38;
const ARRIVED_GAP = 0.02;

type GrowthMotion = { growth: ThreadGrowth; frameAt: number };

/**
 * 引いたばかりの糸を、指を追って伸ばす。React が描いた伸び終えた姿を、画面に出る前に伸びる途中の姿へ描き替える。
 * 返す ref には、最後に引いた1本が入る。
 */
export function useThreadGrowth(
  figureRef: RefObject<SVGSVGElement | null>,
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
  trails: readonly ThreadTrail[],
  settled: boolean,
): RefObject<LastDrawnLink | null> {
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const shownRef = useRef({ board, edgeStates });
  const trailsRef = useRef(trails);
  const motionRef = useRef<GrowthMotion | null>(null);
  const frameRef = useRef(0);
  const lastDrawnRef = useRef<LastDrawnLink | null>(null);

  useLayoutEffect(() => {
    function follow(event: PointerEvent) {
      // 遊び方の例とゴールの盤面のように、1つの画面にほかの盤面も並ぶ。
      const input =
        event.target instanceof Element
          ? event.target.closest("[data-board-input]")
          : null;
      const onBoard =
        input !== null &&
        figureRef.current?.parentElement === input.parentElement;
      if (event.type === "pointerdown" || onBoard) {
        pointerRef.current = onBoard
          ? { x: event.clientX, y: event.clientY }
          : null;
      }
    }
    function forget() {
      pointerRef.current = null;
    }
    // 盤面が糸を引くより先に、指の位置を覚える。
    window.addEventListener("pointerdown", follow, true);
    window.addEventListener("pointermove", follow, true);
    window.addEventListener("pointerup", follow, true);
    window.addEventListener("keydown", forget, true);
    return () => {
      window.removeEventListener("pointerdown", follow, true);
      window.removeEventListener("pointermove", follow, true);
      window.removeEventListener("pointerup", follow, true);
      window.removeEventListener("keydown", forget, true);
      cancelAnimationFrame(frameRef.current);
    };
  }, [figureRef]);

  useLayoutEffect(() => {
    function toPoint(cell: number): BoardPoint {
      return getCellCenter(board, cell);
    }

    function drawTrails(motion: GrowthMotion | null) {
      for (const trail of trailsRef.current) {
        const path =
          motion === null
            ? getThreadPath(trail.cells.map(toPoint), trail.closed)
            : getGrowingPath(trail, motion.growth, toPoint);
        figureRef.current
          ?.querySelector(
            `[data-thread="${trail.cells.join(" ")}"] [data-line]`,
          )
          ?.setAttribute("d", path);
      }
    }

    function advance(now: number) {
      const motion = motionRef.current;
      if (motion === null) {
        return;
      }
      const { cells, tip } = motion.growth;
      const end = cells.length - 1;
      const elapsed = Math.max(0, now - motion.frameAt);
      const chased = end - (end - tip) * Math.exp(-elapsed / CHASE_MS);
      if (end - chased < ARRIVED_GAP) {
        motionRef.current = null;
        drawTrails(null);
        return;
      }
      motion.growth = { cells, tip: chased };
      motion.frameAt = now;
      drawTrails(motion);
      frameRef.current = requestAnimationFrame(advance);
    }

    function stop() {
      cancelAnimationFrame(frameRef.current);
      if (motionRef.current !== null) {
        motionRef.current = null;
        drawTrails(null);
      }
    }

    /** 指で引いたときは指までの遠さ、ほかのときは、前からある糸につながる端を遠いとみなす。 */
    function createTipMeasure(before: PearlLoopEdgeStates) {
      const frame = figureRef.current?.getBoundingClientRect();
      const pointer = pointerRef.current;
      if (pointer === null || !frame?.width) {
        return (cell: number) =>
          listPearlLoopThreadDirections(board, before, cell).length;
      }
      const unit = frame.width / (board.columns + BOARD_MARGIN * 2);
      const finger = {
        x: (pointer.x - frame.left) / unit - BOARD_MARGIN,
        y: (pointer.y - frame.top) / unit - BOARD_MARGIN,
      };
      return function measureFromFinger(cell: number) {
        const { x, y } = toPoint(cell);
        return Math.hypot(x - finger.x, y - finger.y);
      };
    }

    const { board: shownBoard, edgeStates: before } = shownRef.current;
    shownRef.current = { board, edgeStates };
    trailsRef.current = trails;
    if (shownBoard !== board) {
      lastDrawnRef.current = null;
    }
    if (settled || shownBoard !== board) {
      stop();
      return;
    }
    if (before === edgeStates) {
      return;
    }
    if (
      before.some(
        (state, edge) => state === "thread" && edgeStates[edge] !== "thread",
      )
    ) {
      stop();
    }
    const drawnEdges = edgeStates.flatMap((state, edge) =>
      state === "thread" && before[edge] !== "thread"
        ? [getPearlLoopEdgeCells(board, edge)]
        : [],
    );
    const drawn = orderDrawnCells(drawnEdges, createTipMeasure(before));
    const [from, to] = drawn.slice(-2);
    if (from === undefined || to === undefined) {
      return;
    }
    lastDrawnRef.current = { from, to };
    if (prefersReducedMotion()) {
      return;
    }
    const now = performance.now();
    const current = motionRef.current;
    const continues =
      current !== null && current.growth.cells.at(-1) === drawn[0];
    motionRef.current = {
      growth: continues
        ? {
            cells: [...current.growth.cells, ...drawn.slice(1)],
            tip: current.growth.tip,
          }
        : { cells: drawn, tip: 0 },
      frameAt: now,
    };
    cancelAnimationFrame(frameRef.current);
    advance(now);
  }, [board, edgeStates, figureRef, settled, trails]);

  return lastDrawnRef;
}
