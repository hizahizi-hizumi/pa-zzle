import type { NumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import type { NumberSnakeLink } from "@/games/number-snake/puzzle/rules";
import {
  getCellCenter,
  SHAPE_CELL_SIZE,
} from "@/games/number-snake/ui/board/board-geometry";
import {
  NUMBER_SNAKE_BODY_GROW_MS,
  NUMBER_SNAKE_TUG_PEAK_OFFSET,
} from "@/games/number-snake/ui/board/board-motion-timing";
import type {
  BodyHalf,
  BodySegment,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/body-shape";
import {
  listNumberElements,
  type NumberElement,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/number-elements";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

const SETTLE_MS = 180;

/** つながった相手の数字が、置いた数字へ引かれる距離。マスの一辺を1とする。 */
const TUG_DISTANCE = 0.07;

function getSettleKeyframes(toLength: NumberElement["toLength"]): Keyframe[] {
  return [
    { transform: `translateY(${toLength(-0.1)}) scale(1.14)` },
    { transform: "translateY(0) scale(0.96)", offset: 0.6 },
    { transform: "none" },
  ];
}

type NumberSnakeBoardFigure = {
  numbers: NumberSnakeNumbers;
  links: readonly NumberSnakeLink[];
  segments: readonly BodySegment[];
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

const shownKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 1 }];
const hiddenKeyframes: Keyframe[] = [{ opacity: 0 }, { opacity: 0 }];

function getHalfGrowthKeyframes({ roundTipReach }: BodyHalf): Keyframe[] {
  // 破線の間は、次の破線が道の中に入らない長さにする。
  return [0, roundTipReach].map((length) => ({
    opacity: 1,
    strokeLinecap: "round",
    strokeDasharray: `${length} 3`,
  }));
}

/** 新しくつながった2つの節から、丸い先の胴を境まで伸ばし合う。着いたら、境でぴったり合う姿に替わる。 */
function animateBodyGrowth(
  boardElement: HTMLElement,
  before: NumberSnakeBoardFigure,
  after: NumberSnakeBoardFigure,
): void {
  function animateParts(selector: string, keyframes: Keyframe[]): void {
    for (const element of boardElement.querySelectorAll(selector)) {
      element.animate?.(keyframes, {
        duration: NUMBER_SNAKE_BODY_GROW_MS,
        easing: MOTION_EASING.standard,
      });
    }
  }

  function isNewlyConnected(number: number): boolean {
    return (
      after.links[number - 1]?.state === "connected" &&
      before.links[number - 1]?.state !== "connected"
    );
  }

  for (const { number, body } of after.segments) {
    const growing = {
      before: isNewlyConnected(number - 1),
      after: isNewlyConnected(number),
    };
    if (body === null || (!growing.before && !growing.after)) {
      continue;
    }
    animateParts(
      `[data-body="${number}"], [data-covered-segment="${number}"]`,
      hiddenKeyframes,
    );
    animateParts(`[data-body-middle="${number}"]`, shownKeyframes);
    for (const [side, half] of [
      ["before", body.beforeHalf],
      ["after", body.afterHalf],
    ] as const) {
      if (half) {
        animateParts(
          `[data-body-half="${number}-${side}"]`,
          growing[side] ? getHalfGrowthKeyframes(half) : shownKeyframes,
        );
      }
    }
  }
}

/** 胴が曲がるか伸びて数字の置き場所が変わったとき、元の所から滑らせる。引く動きと重ねられるよう、数字の箱の中を動かす。 */
function animateNumberShifts(
  boardElement: HTMLElement,
  before: NumberSnakeBoardFigure,
  after: NumberSnakeBoardFigure,
): void {
  for (const { number, cellIndex, numberOffset } of after.segments) {
    const previous = before.segments.find(
      (segment) => segment.number === number && segment.cellIndex === cellIndex,
    );
    if (previous === undefined) {
      continue;
    }
    const x = previous.numberOffset.x - numberOffset.x;
    const y = previous.numberOffset.y - numberOffset.y;
    if (x === 0 && y === 0) {
      continue;
    }
    boardElement.querySelector(`[data-number="${number}"] > svg`)?.animate?.(
      [
        {
          transform: `translate(${(x / SHAPE_CELL_SIZE) * 100}%, ${(y / SHAPE_CELL_SIZE) * 100}%)`,
        },
        { transform: "none" },
      ],
      {
        duration: NUMBER_SNAKE_BODY_GROW_MS,
        easing: MOTION_EASING.standard,
      },
    );
  }
}

/** 置いた数字を盤に座らせ、新しくつながった胴を伸ばして、相手の数字を引く。 */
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
  animateBodyGrowth(boardElement, before, after);
  animateNumberShifts(boardElement, before, after);

  for (const [index, link] of after.links.entries()) {
    if (
      link.state !== "connected" ||
      before.links[index]?.state === "connected"
    ) {
      continue;
    }
    const startsAtPlaced = placedNumbers.has(link.number);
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
