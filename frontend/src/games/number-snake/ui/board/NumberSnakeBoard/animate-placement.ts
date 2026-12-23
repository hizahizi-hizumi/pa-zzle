import type { NumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import type { NumberSnakeLink } from "@/games/number-snake/puzzle/rules";
import { getCellCenter } from "@/games/number-snake/ui/board/board-geometry";
import {
  NUMBER_SNAKE_CORD_PULL_MS,
  NUMBER_SNAKE_CORD_TUG_PEAK_OFFSET,
} from "@/games/number-snake/ui/board/board-motion-timing";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

const SETTLE_MS = 180;

/** つながった相手の玉が、置いた玉へ引かれる距離。玉の大きさを1とする。 */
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

/** 置いた玉から相手の玉へ線を伸ばす。 */
function getCordKeyframes(startsAtPlaced: boolean): Keyframe[] {
  return [
    { strokeDasharray: "1 1", strokeDashoffset: startsAtPlaced ? 1 : -1 },
    { strokeDasharray: "1 1", strokeDashoffset: 0 },
  ];
}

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
    { transform: "none" },
    {
      transform: `translate(${x}%, ${y}%)`,
      offset: NUMBER_SNAKE_CORD_TUG_PEAK_OFFSET,
    },
    { transform: "none" },
  ];
}

/** 置いた玉を盤に座らせ、新しくつながった線を伸ばして相手の玉を引く。 */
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
      .querySelector(`[data-bead="${number}"]`)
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
    for (const line of boardElement.querySelectorAll(
      `[data-link="${link.number}"] line`,
    )) {
      line.animate?.(getCordKeyframes(startsAtPlaced), {
        duration: NUMBER_SNAKE_CORD_PULL_MS,
        easing: MOTION_EASING.enter,
      });
    }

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
      .querySelector(`[data-bead="${neighbor}"]`)
      ?.animate?.(getTugKeyframes(size, neighborCellIndex, placedCellIndex), {
        duration: NUMBER_SNAKE_CORD_PULL_MS,
        easing: MOTION_EASING.standard,
      });
  }
}
