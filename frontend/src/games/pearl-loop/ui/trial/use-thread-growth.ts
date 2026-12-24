import { type RefObject, useLayoutEffect, useRef } from "react";

import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { getPearlLoopEdgeCells } from "@/games/pearl-loop/puzzle/grid";
import {
  BOARD_MARGIN,
  type BoardPoint,
  getCellCenter,
} from "@/games/pearl-loop/ui/board/board-geometry";
import {
  getThreadPath,
  type ThreadTrail,
} from "@/games/pearl-loop/ui/board/thread-path";
import {
  getGrowingPath,
  getGrowthTip,
  getWakePath,
  orderDrawnCells,
  type ThreadGrowth,
} from "@/games/pearl-loop/ui/trial/thread-growth";
import { prefersReducedMotion } from "@/lib/motion";

/** 糸の先が、指のいるマスとの差をこの時間ごとに約 1/3 へ縮める。1本なら約 200ms で追い付く。 */
const CHASE_MS = 48;
const ARRIVED_GAP = 0.02;
const SETTLE_MS = 190;
const SWAY_PERIOD_MS = 95;
const SWAY_DECAY_MS = 62;
const WAKE_LENGTH = 2.2;

type GrowthMotion = {
  growth: ThreadGrowth;
  drawnAt: number;
  arrivedAt: number | null;
  frameAt: number;
};

type ThreadGrowthLook = {
  sway: number;
  tipReach: number;
  /** 伸びる途中でも、描き終えた姿にする。 */
  settled: boolean;
};

/** 引いたばかりの糸を、指を追って伸ばす。React が描いた完成形を、描く前に伸びる途中の姿へ描き替える。 */
export function useThreadGrowth(
  figureRef: RefObject<SVGSVGElement | null>,
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
  trails: readonly ThreadTrail[],
  { sway: threadSway, tipReach, settled }: ThreadGrowthLook,
): void {
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const edgeStatesRef = useRef(edgeStates);
  const trailsRef = useRef(trails);
  const motionRef = useRef<GrowthMotion | null>(null);
  const frameRef = useRef(0);

  useLayoutEffect(() => {
    function follow(event: PointerEvent) {
      const onBoard =
        event.target instanceof Element &&
        event.target.closest("[data-board-input]") !== null;
      if (event.type === "pointerdown" || onBoard) {
        pointerRef.current = onBoard
          ? { x: event.clientX, y: event.clientY }
          : null;
      }
    }
    // 盤面が糸を引くより先に、指の位置を覚える。
    window.addEventListener("pointerdown", follow, true);
    window.addEventListener("pointermove", follow, true);
    window.addEventListener("pointerup", follow, true);
    return () => {
      window.removeEventListener("pointerdown", follow, true);
      window.removeEventListener("pointermove", follow, true);
      window.removeEventListener("pointerup", follow, true);
      cancelAnimationFrame(frameRef.current);
    };
  }, []);

  useLayoutEffect(() => {
    function toPoint(cell: number): BoardPoint {
      return getCellCenter(board, cell);
    }

    function drawTrails(motion: GrowthMotion | null, sway: number) {
      for (const trail of trailsRef.current) {
        const path =
          motion === null
            ? getThreadPath(trail.cells.map(toPoint), trail.closed)
            : getGrowingPath(trail, motion.growth, sway, toPoint);
        const lines = figureRef.current?.querySelectorAll(
          `[data-thread="${trail.cells.join(" ")}"] [data-line]`,
        );
        for (const line of lines ?? []) {
          line.setAttribute("d", path);
        }
      }
    }

    function drawTip(motion: GrowthMotion, now: number) {
      const strength =
        motion.arrivedAt === null
          ? 1
          : Math.max(0, 1 - (now - motion.arrivedAt) / SETTLE_MS);
      const { x, y, angle } = getGrowthTip(motion.growth, toPoint);
      const tip = figureRef.current?.querySelector("[data-tip]");
      const room = {
        x: Math.cos((angle * Math.PI) / 180) > 0 ? board.columns - x : x,
        y: Math.sin((angle * Math.PI) / 180) > 0 ? board.rows - y : y,
      };
      const ahead = Math.abs(angle) % 180 < 45 || Math.abs(angle) > 135;
      const scale = Math.min(1, (ahead ? room.x : room.y) / tipReach);
      tip?.setAttribute(
        "transform",
        `translate(${x} ${y}) rotate(${angle}) scale(${scale})`,
      );
      tip?.setAttribute("opacity", `${strength}`);
      const wake = figureRef.current?.querySelector("[data-wake]");
      wake?.setAttribute("opacity", `${strength}`);
      const wakePath = getWakePath(motion.growth, WAKE_LENGTH, toPoint);
      for (const line of wake?.querySelectorAll("path") ?? []) {
        line.setAttribute("d", wakePath);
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
      const arrived = end - chased < ARRIVED_GAP;
      motion.growth = { cells, tip: arrived ? end : chased };
      motion.frameAt = now;
      motion.arrivedAt ??= arrived ? now : null;
      const age = now - motion.drawnAt;
      const sway =
        threadSway *
        Math.exp(-age / SWAY_DECAY_MS) *
        Math.cos((age / SWAY_PERIOD_MS) * Math.PI * 2);
      drawTip(motion, now);
      if (motion.arrivedAt !== null && now - motion.arrivedAt >= SETTLE_MS) {
        motionRef.current = null;
        drawTrails(null, 0);
        return;
      }
      drawTrails(motion, sway);
      frameRef.current = requestAnimationFrame(advance);
    }

    function stop() {
      motionRef.current = null;
      cancelAnimationFrame(frameRef.current);
      drawTrails(null, 0);
      for (const part of figureRef.current?.querySelectorAll(
        "[data-tip], [data-wake]",
      ) ?? []) {
        part.setAttribute("opacity", "0");
      }
    }

    const previous = edgeStatesRef.current;
    edgeStatesRef.current = edgeStates;
    trailsRef.current = trails;
    const frame = figureRef.current?.getBoundingClientRect();
    const pointer = pointerRef.current;
    const drawnEdges = edgeStates.flatMap((state, edge) =>
      state === "thread" && previous[edge] !== "thread"
        ? [getPearlLoopEdgeCells(board, edge)]
        : [],
    );
    const erased = edgeStates.some(
      (state, edge) => state !== "thread" && previous[edge] === "thread",
    );
    if (settled) {
      stop();
    }
    if (settled || previous === edgeStates) {
      return;
    }
    if (erased) {
      stop();
    }
    if (
      drawnEdges.length === 0 ||
      pointer === null ||
      frame === undefined ||
      previous.length !== edgeStates.length ||
      prefersReducedMotion()
    ) {
      return;
    }
    const unit = frame.width / (board.columns + BOARD_MARGIN * 2);
    const finger = {
      x: (pointer.x - frame.left) / unit - BOARD_MARGIN,
      y: (pointer.y - frame.top) / unit - BOARD_MARGIN,
    };
    const drawn = orderDrawnCells(drawnEdges, function measure(cell) {
      const { x, y } = toPoint(cell);
      return Math.hypot(x - finger.x, y - finger.y);
    });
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
      drawnAt: now,
      arrivedAt: null,
      frameAt: now,
    };
    cancelAnimationFrame(frameRef.current);
    advance(now);
  }, [board, edgeStates, figureRef, settled, threadSway, tipReach, trails]);
}
