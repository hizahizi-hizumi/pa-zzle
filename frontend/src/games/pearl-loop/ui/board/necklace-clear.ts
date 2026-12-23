import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { findPearlLoopOnlyLoop } from "@/games/pearl-loop/puzzle/loop";
import {
  type BoardPoint,
  getCellCenter,
} from "@/games/pearl-loop/ui/board/board-geometry";
import { getNecklacePoints } from "@/games/pearl-loop/ui/board/necklace-shape";
import {
  getThreadPath,
  THREAD_CORNER_REACH,
} from "@/games/pearl-loop/ui/board/thread-path";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

const FADE_MS = 240;
const GATHER_DELAY_MS = 160;
const GATHER_MS = 900;
const PEARL_POP_MS = 320;
/** 輪を1周して全部の真珠が順に光り終えるまでの、最初と最後の真珠の間。 */
const PEARL_ROUND_MS = 600;
const CLEAR_HOLD_MS = 700;
/** 動きを減らす設定でも、完成した首飾りを見渡す時間を取る。 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 2_000;

/** 首飾りの形では、角を残さず、点の間の真ん中から曲げ続ける。 */
const NECKLACE_CORNER_REACH = 0.5;

const fadeOutKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }];

const pearlPopKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.18)", offset: 0.4 },
  { transform: "scale(1)" },
];

/** 盤面の輪が、首飾りの形へ動く道のり。`cells`・`from`・`to` は、輪をたどった順にそろえる。 */
export type NecklaceGathering = {
  cells: readonly number[];
  from: readonly BoardPoint[];
  to: readonly BoardPoint[];
};

/** `order` は、輪をたどった順の真珠の番号。最後の真珠が照り始めると、首飾りがそろう。 */
export function getPearlShineStartMs(
  order: number,
  pearlCount: number,
): number {
  const intervalMs = PEARL_ROUND_MS / Math.max(1, pearlCount - 1);
  return GATHER_DELAY_MS + GATHER_MS + order * intervalMs;
}

export function createNecklaceGathering(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
): NecklaceGathering {
  const cells = findPearlLoopOnlyLoop(board, edgeStates) ?? [];
  return {
    cells,
    from: cells.map((cell) => getCellCenter(board, cell)),
    to: getNecklacePoints(board, cells, (cell) => board.pearls[cell] !== null),
  };
}

/** `ratio` は、盤面の輪で 0、首飾りの形で 1。 */
export function getGatheringThreadPath(
  { from, to }: NecklaceGathering,
  ratio: number,
): string {
  const points = from.map(function gather(start, order) {
    const end = to[order] ?? start;
    return {
      x: start.x + (end.x - start.x) * ratio,
      y: start.y + (end.y - start.y) * ratio,
    };
  });
  return getThreadPath(
    points,
    true,
    THREAD_CORNER_REACH + (NECKLACE_CORNER_REACH - THREAD_CORNER_REACH) * ratio,
  );
}

function animatePart(
  element: Element | null,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): Animation[] {
  const animation = element?.animate?.(keyframes, options);
  return animation ? [animation] : [];
}

/** `figure` には、首飾りの形に整え終えた姿を描いておく。盤面の輪からその姿へ動かし、真珠を順に光らせる。 */
export function playNecklaceClear(
  figure: SVGSVGElement,
  gathering: NecklaceGathering,
  onFinished: () => void,
): () => void {
  const threads = figure.querySelectorAll("[data-necklace-thread]");
  let frame = 0;

  function drawThread(ratio: number) {
    const path = getGatheringThreadPath(gathering, ratio);
    for (const thread of threads) {
      thread.setAttribute("d", path);
    }
  }

  function listPearlParts(attribute: string) {
    return gathering.cells.flatMap(function findPart(cell, order) {
      const element = figure.querySelector(`[${attribute}="${cell}"]`);
      return element ? [{ element, order }] : [];
    });
  }

  function animateGathering(): Animation[] {
    return listPearlParts("data-pearl").flatMap(({ element, order }) => {
      const from = gathering.from[order] ?? { x: 0, y: 0 };
      const to = gathering.to[order] ?? from;
      return animatePart(
        element,
        [
          { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` },
          { transform: "translate(0px, 0px)" },
        ],
        {
          duration: GATHER_MS,
          delay: GATHER_DELAY_MS,
          easing: MOTION_EASING.standard,
          fill: "backwards",
        },
      );
    });
  }

  /** 糸を、真珠の動きと同じ進み具合で描き続ける。 */
  function followPearls(pearlMotion: Animation) {
    const ratio = pearlMotion.effect?.getComputedTiming().progress ?? 1;
    drawThread(ratio);
    if (ratio < 1) {
      frame = requestAnimationFrame(() => followPearls(pearlMotion));
    }
  }

  const cancel = playAnimations({
    animate() {
      const fades = [...figure.querySelectorAll("[data-clear-fade]")].flatMap(
        (element) =>
          animatePart(element, fadeOutKeyframes, {
            duration: FADE_MS,
            fill: "backwards",
          }),
      );
      const gatherings = animateGathering();
      const [pearlMotion] = gatherings;
      if (pearlMotion) {
        followPearls(pearlMotion);
      }
      const bodies = listPearlParts("data-pearl-body");
      const pops = bodies.flatMap(({ element }, order) =>
        animatePart(element, pearlPopKeyframes, {
          duration: PEARL_POP_MS,
          delay: getPearlShineStartMs(order, bodies.length),
          easing: MOTION_EASING.celebrate,
        }),
      );
      return [...fades, ...gatherings, ...pops];
    },
    completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
    reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
    unanimatedHoldMs: 0,
    onFinished,
  });

  return function cancelClear() {
    cancel();
    cancelAnimationFrame(frame);
    drawThread(1);
  };
}
