import { type RefObject, useLayoutEffect, useRef } from "react";

import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import {
  createEmptyPearlLoopEdgeStates,
  type PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import { listPearlLoopThreadDirections } from "@/games/pearl-loop/puzzle/loop";
import type { PearlLoopBoardStatus } from "@/games/pearl-loop/puzzle/rules";
import { getCellCenter } from "@/games/pearl-loop/ui/board/board-geometry";
import {
  getThreadPath,
  listThreadTrails,
} from "@/games/pearl-loop/ui/board/thread-path";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

const PEARL_PASS_MS = 180;
const RIM_APPEAR_MS = 150;
const THREAD_FADE_MS = 150;

const pearlPassKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.08)", offset: 0.4 },
  { transform: "scale(1)" },
];

/** 縁取りを、真珠の下から広げて出す。 */
const rimAppearKeyframes: Keyframe[] = [
  { transform: "scale(0.84)" },
  { transform: "scale(1)" },
];

type ShownBoard = {
  board: PearlLoopBoard;
  edgeStates: PearlLoopEdgeStates;
  erasingEdges: readonly number[];
  status: PearlLoopBoardStatus;
};

/** 盤面が変わった所に、真珠を通った・縁取りが付いた・糸が消えたことの、小さな動きを1つずつ添える。 */
export function useChangeResponse(
  figureRef: RefObject<SVGSVGElement | null>,
  { board, edgeStates, erasingEdges, status }: ShownBoard,
): void {
  const shownRef = useRef({ board, edgeStates, erasingEdges, status });

  useLayoutEffect(() => {
    const before = shownRef.current;
    shownRef.current = { board, edgeStates, erasingEdges, status };
    const figure = figureRef.current;
    if (
      figure === null ||
      typeof figure.animate !== "function" ||
      before.board !== board ||
      prefersReducedMotion()
    ) {
      return;
    }

    function animate(selector: string, keyframes: Keyframe[], ms: number) {
      for (const part of figure?.querySelectorAll(selector) ?? []) {
        part.animate(keyframes, {
          duration: ms,
          easing: MOTION_EASING.standard,
        });
      }
    }

    function isPassed(states: PearlLoopEdgeStates, cell: number): boolean {
      return listPearlLoopThreadDirections(board, states, cell).length === 2;
    }

    for (const [cell, state] of status.pearlStates.entries()) {
      if (state === null) {
        continue;
      }
      if (
        before.edgeStates !== edgeStates &&
        isPassed(edgeStates, cell) &&
        !isPassed(before.edgeStates, cell)
      ) {
        animate(`[data-pearl="${cell}"]`, pearlPassKeyframes, PEARL_PASS_MS);
      }
      if (state !== "pending" && state !== before.status.pearlStates[cell]) {
        animate(`[data-rim="${cell}"]`, rimAppearKeyframes, RIM_APPEAR_MS);
      }
    }

    const vanished = before.edgeStates.reduce(
      (states, state, edge) =>
        (state === "thread" || before.erasingEdges.includes(edge)) &&
        edgeStates[edge] !== "thread" &&
        !erasingEdges.includes(edge)
          ? states.with(edge, "thread")
          : states,
      createEmptyPearlLoopEdgeStates(board),
    );
    const layer = figure.querySelector("[data-vanishing]");
    for (const { cells, closed } of listThreadTrails(board, vanished)) {
      const line = document.createElementNS(figure.namespaceURI, "path");
      line.setAttribute(
        "d",
        getThreadPath(
          cells.map((cell) => getCellCenter(board, cell)),
          closed,
        ),
      );
      layer?.append(line);
      line.animate([{ opacity: 0.4 }, { opacity: 0 }], {
        duration: THREAD_FADE_MS,
        easing: MOTION_EASING.exit,
      }).onfinish = () => line.remove();
    }
  }, [board, edgeStates, erasingEdges, figureRef, status]);
}
