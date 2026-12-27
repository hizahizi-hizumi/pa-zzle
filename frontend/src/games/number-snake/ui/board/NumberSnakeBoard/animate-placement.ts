import type { NumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import type { NumberSnakeLink } from "@/games/number-snake/puzzle/rules";
import { getCellCenter } from "@/games/number-snake/ui/board/board-geometry";
import {
  NUMBER_SNAKE_LINK_GROW_MS,
  NUMBER_SNAKE_TUG_PEAK_OFFSET,
} from "@/games/number-snake/ui/board/board-motion-timing";
import {
  listNumberElements,
  type NumberElement,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/number-elements";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

const SETTLE_MS = 180;

/** つながった相手の数字が、置いた数字へ引かれる距離。マスの一辺を1とする。 */
const TUG_DISTANCE = 0.07;

type NumberSnakeBoardFigure = {
  numbers: NumberSnakeNumbers;
  links: readonly NumberSnakeLink[];
};

function getSettleKeyframes(toLength: NumberElement["toLength"]): Keyframe[] {
  return [
    { transform: `translateY(${toLength(-0.1)}) scale(1.14)` },
    { transform: "translateY(0) scale(0.96)", offset: 0.6 },
    { transform: "none" },
  ];
}

function getTugKeyframes(
  size: number,
  neighborCellIndex: number,
  placedCellIndex: number,
  toLength: NumberElement["toLength"],
): Keyframe[] {
  const neighbor = getCellCenter(size, neighborCellIndex);
  const placed = getCellCenter(size, placedCellIndex);
  const x = toLength((placed.x - neighbor.x) * TUG_DISTANCE);
  const y = toLength((placed.y - neighbor.y) * TUG_DISTANCE);
  return [
    { transform: "none", easing: MOTION_EASING.standard },
    {
      transform: `translate(${x}, ${y})`,
      offset: NUMBER_SNAKE_TUG_PEAK_OFFSET,
      easing: MOTION_EASING.standard,
    },
    { transform: "none" },
  ];
}

/** 線は小さい数字から大きい数字へ向けて描いてあるので、大きい数字の側から伸ばすときは、破線を逆へずらす。 */
function getGrowthKeyframes(from: "smaller" | "larger"): Keyframe[] {
  return [from === "smaller" ? 1 : -1, 0].map((strokeDashoffset) => ({
    strokeDasharray: "1 1",
    strokeDashoffset,
  }));
}

/** 置いた数字を盤に座らせ、新しくつながった数字へ線を伸ばして、相手の数字を引く。 */
export function animatePlacement(
  boardElement: HTMLElement,
  size: number,
  before: NumberSnakeBoardFigure,
  after: NumberSnakeBoardFigure,
): void {
  if (prefersReducedMotion()) {
    return;
  }

  const placedNumbers = new Set(
    after.numbers.flatMap((number, cellIndex) =>
      number !== null && number !== before.numbers[cellIndex] ? [number] : [],
    ),
  );
  for (const number of placedNumbers) {
    for (const { element, toLength } of listNumberElements(
      boardElement,
      number,
    )) {
      element.animate?.(getSettleKeyframes(toLength), {
        duration: SETTLE_MS,
        easing: MOTION_EASING.enter,
      });
    }
  }

  for (const [index, link] of after.links.entries()) {
    if (
      link.state !== "connected" ||
      before.links[index]?.state === "connected"
    ) {
      continue;
    }
    const growsFromSmaller = placedNumbers.has(link.number);
    boardElement
      .querySelector(`[data-link="${link.number}"]`)
      ?.animate?.(getGrowthKeyframes(growsFromSmaller ? "smaller" : "larger"), {
        duration: NUMBER_SNAKE_LINK_GROW_MS,
        easing: MOTION_EASING.standard,
      });

    const neighbor = growsFromSmaller ? link.number + 1 : link.number;
    if (placedNumbers.has(neighbor)) {
      continue;
    }
    const [smallerCellIndex, largerCellIndex] = link.cellIndices;
    const [placedCellIndex, neighborCellIndex] = growsFromSmaller
      ? [smallerCellIndex, largerCellIndex]
      : [largerCellIndex, smallerCellIndex];
    for (const { element, toLength } of listNumberElements(
      boardElement,
      neighbor,
    )) {
      element.animate?.(
        getTugKeyframes(size, neighborCellIndex, placedCellIndex, toLength),
        { duration: NUMBER_SNAKE_LINK_GROW_MS },
      );
    }
  }
}
