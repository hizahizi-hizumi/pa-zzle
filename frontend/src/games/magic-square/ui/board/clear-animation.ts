import { MOTION_EASING } from "@/lib/motion";

export const MAGIC_SQUARE_CLEAR_STAGE_INTERVAL_MS = 300;
export const MAGIC_SQUARE_CLEAR_FINISH_DELAY_MS = 1_000;
const CLEAR_SWEEP_MS = 180;
const CLEAR_GLINT_MS = 220;
const CLEAR_SUM_POP_MS = 360;
const CLEAR_FINISH_MS = 520;
export const MAGIC_SQUARE_CLEAR_HOLD_MS = 280;
export const MAGIC_SQUARE_CLEAR_STILL_HOLD_MS = 600;

const glintKeyframes: Keyframe[] = [
  { opacity: 0 },
  { opacity: 1, offset: 0.35 },
  { opacity: 0 },
];
const finishGlintKeyframes: Keyframe[] = [
  { opacity: 0 },
  { opacity: 0.8, offset: 0.3 },
  { opacity: 0 },
];
const sumPopKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.3)", offset: 0.4 },
  { transform: "scale(1)" },
];
const markFlashKeyframes: Keyframe[] = [
  { opacity: 1 },
  { opacity: 0.25, offset: 0.4 },
  { opacity: 1 },
];

type ClearStage = {
  layer: "first" | "second";
  getSweepPosition: (
    row: number,
    column: number,
    size: number,
  ) => number | null;
  lineKind: "row" | "column" | "diagonal";
};

// 同じ層の光が重なると後のアニメーションが前の光を消してちらつくため、段と仕上げを2層に振り分ける。
const clearStages: readonly ClearStage[] = [
  {
    layer: "first",
    getSweepPosition(_, column) {
      return column;
    },
    lineKind: "row",
  },
  {
    layer: "second",
    getSweepPosition(row) {
      return row;
    },
    lineKind: "column",
  },
  {
    layer: "first",
    getSweepPosition(row, column, size) {
      return row === column || row + column === size - 1 ? row : null;
    },
    lineKind: "diagonal",
  },
];

function readCellPosition(element: HTMLElement): {
  row: number;
  column: number;
} {
  return {
    row: Number(element.dataset.row),
    column: Number(element.dataset.column),
  };
}

export function animateMagicSquareClear(
  frame: HTMLElement,
  size: number,
): Animation[] {
  const sweepStepMs = CLEAR_SWEEP_MS / size;
  const stageAnimations = clearStages.flatMap((stage, stageIndex) => {
    const stageStartMs = stageIndex * MAGIC_SQUARE_CLEAR_STAGE_INTERVAL_MS;
    const glints = Array.from(
      frame.querySelectorAll<HTMLElement>(
        `[data-clear-glint="${stage.layer}"]`,
      ),
    ).flatMap((glint) => {
      const { row, column } = readCellPosition(glint);
      const position = stage.getSweepPosition(row, column, size);
      return position === null
        ? []
        : [
            glint.animate(glintKeyframes, {
              duration: CLEAR_GLINT_MS,
              delay: stageStartMs + position * sweepStepMs,
              easing: MOTION_EASING.standard,
            }),
          ];
    });
    const sumPopDelayMs = stageStartMs + CLEAR_SWEEP_MS;
    const sums = Array.from(
      frame.querySelectorAll<HTMLElement>(
        `[data-line-kind="${stage.lineKind}"]`,
      ),
      (sum) =>
        sum.animate(sumPopKeyframes, {
          duration: CLEAR_SUM_POP_MS,
          delay: sumPopDelayMs,
          easing: MOTION_EASING.celebrate,
        }),
    );
    const marks =
      stage.lineKind === "diagonal"
        ? Array.from(
            frame.querySelectorAll<HTMLElement>("[data-diagonal-mark]"),
            (mark) =>
              mark.animate(markFlashKeyframes, {
                duration: CLEAR_SWEEP_MS + CLEAR_GLINT_MS,
                delay: stageStartMs,
                easing: MOTION_EASING.standard,
              }),
          )
        : [];
    return [...glints, ...sums, ...marks];
  });
  const finishGlints = Array.from(
    frame.querySelectorAll<HTMLElement>('[data-clear-glint="second"]'),
    (glint) =>
      glint.animate(finishGlintKeyframes, {
        duration: CLEAR_FINISH_MS,
        delay: MAGIC_SQUARE_CLEAR_FINISH_DELAY_MS,
        easing: MOTION_EASING.standard,
      }),
  );
  const magicSum = frame.querySelector<HTMLElement>("[data-magic-sum]");
  const magicSumPop = magicSum
    ? [
        magicSum.animate(sumPopKeyframes, {
          duration: CLEAR_FINISH_MS,
          delay: MAGIC_SQUARE_CLEAR_FINISH_DELAY_MS,
          easing: MOTION_EASING.celebrate,
        }),
      ]
    : [];
  return [...stageAnimations, ...finishGlints, ...magicSumPop];
}
