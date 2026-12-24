import type { NumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import type { NumberSnakeLink } from "@/games/number-snake/puzzle/rules";
import { getCellCenter } from "@/games/number-snake/ui/board/board-geometry";
import {
  NUMBER_SNAKE_BODY_GROW_MS,
  NUMBER_SNAKE_TUG_PEAK_OFFSET,
} from "@/games/number-snake/ui/board/board-motion-timing";
import { getPathGrowthKeyframes } from "@/games/number-snake/ui/board/path-growth";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

const SETTLE_MS = 180;

/** つながった相手の数字が、置いた数字へ引かれる距離。マスの一辺を1とする。 */
const TUG_DISTANCE = 0.07;

const settleKeyframes: Keyframe[] = [
  { transform: "translateY(-10%) scale(1.14)" },
  { transform: "translateY(0) scale(0.96)", offset: 0.6 },
  { transform: "none" },
];

type NumberSnakeBoardFigure = {
  numbers: NumberSnakeNumbers;
  links: readonly NumberSnakeLink[];
};

function getTugKeyframes(
  size: number,
  neighborCellIndex: number,
  placedCellIndex: number,
): Keyframe[] {
  const neighbor = getCellCenter(size, neighborCellIndex);
  const placed = getCellCenter(size, placedCellIndex);
  const x = (placed.x - neighbor.x) * TUG_DISTANCE * 100;
  const y = (placed.y - neighbor.y) * TUG_DISTANCE * 100;
  return [
    { transform: "none", easing: MOTION_EASING.standard },
    {
      transform: `translate(${x}%, ${y}%)`,
      offset: NUMBER_SNAKE_TUG_PEAK_OFFSET,
      easing: MOTION_EASING.standard,
    },
    { transform: "none" },
  ];
}

/** 置いた数字から相手の数字へ胴を伸ばす。交わりで2本に切れた胴は、置いた側から順に伸ばす。 */
function animateBodyGrowth(
  boardElement: HTMLElement,
  linkNumber: number,
  startsAtPlaced: boolean,
): void {
  const paths = Array.from(
    boardElement.querySelectorAll(`[data-link="${linkNumber}"] path`),
  );
  const direction = startsAtPlaced ? "forward" : "backward";
  const duration = NUMBER_SNAKE_BODY_GROW_MS / paths.length;
  for (const [part, path] of paths.entries()) {
    const order = startsAtPlaced ? part : paths.length - 1 - part;
    path.animate?.(getPathGrowthKeyframes(direction), {
      duration,
      delay: order * duration,
      easing: MOTION_EASING.enter,
      fill: "backwards",
    });
  }
}

/** 置いた数字を盤に座らせ、新しくつながった胴を伸ばして相手の数字を引く。 */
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
    after.numbers.filter(
      (number, cellIndex) =>
        number !== null && number !== before.numbers[cellIndex],
    ),
  );
  for (const number of placedNumbers) {
    boardElement
      .querySelector(`[data-number="${number}"]`)
      ?.animate?.(settleKeyframes, {
        duration: SETTLE_MS,
        easing: MOTION_EASING.enter,
      });
  }

  for (const [index, link] of after.links.entries()) {
    if (
      link.state !== "connected" ||
      before.links[index]?.state === "connected"
    ) {
      continue;
    }
    const startsAtPlaced = placedNumbers.has(link.number);
    animateBodyGrowth(boardElement, link.number, startsAtPlaced);

    const neighbor = startsAtPlaced ? link.number + 1 : link.number;
    const [firstCellIndex, secondCellIndex] = link.cellIndices;
    if (
      placedNumbers.has(neighbor) ||
      firstCellIndex === undefined ||
      secondCellIndex === undefined
    ) {
      continue;
    }
    const [placedCellIndex, neighborCellIndex] = startsAtPlaced
      ? [firstCellIndex, secondCellIndex]
      : [secondCellIndex, firstCellIndex];
    boardElement
      .querySelector(`[data-number="${neighbor}"]`)
      ?.animate?.(getTugKeyframes(size, neighborCellIndex, placedCellIndex), {
        duration: NUMBER_SNAKE_BODY_GROW_MS,
      });
  }
}
