import {
  getTsumeReversiCellPosition,
  type TsumeReversiSide,
} from "@/games/tsume-reversi/puzzle/board";
import { listTsumeReversiCells } from "@/games/tsume-reversi/puzzle/cell-set";
import type { TsumeReversiMove } from "@/games/tsume-reversi/puzzle/rules";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

/** 置いた石を見てから、隣の石が裏返り始めるまで。 */
const FLIP_START_MS = 60;
/** 裏返りが、置いた石から1マス遠くへ移るまで。 */
const FLIP_STEP_MS = 50;
export const FLIP_MS = 240;

/** 石が盤に着くまで。 */
const PLACEMENT_MS = 100;
export const REJECTION_MS = 280;

export const stoneSelector = "[data-stone]";
const stoneBackSelector = "[data-stone-back]";
const rejectedStoneSelector = "[data-rejected-stone]";

const placementKeyframes: Keyframe[] = [
  { transform: "scale(1.25)" },
  { transform: "scale(1)" },
];

/** 石が盤に触れて、また浮いて離れる。 */
const rejectionKeyframes: Keyframe[] = [
  { opacity: 1, transform: "scale(0.94)" },
  { opacity: 1, transform: "scale(0.94)", offset: 0.35 },
  { opacity: 0, transform: "scale(1.15)" },
];
const stillRejectionKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 1 }];

const SHAKE_MS = 240;
/** 休みの側の石が、打てずに揺れるまで。裏返りが見え終えてから揺らす。 */
export const PASS_SHAKE_START_MS = 480;
const shakeKeyframes: Keyframe[] = [
  { translate: "0" },
  { translate: "-18%" },
  { translate: "18%" },
  { translate: "-8%" },
  { translate: "0" },
];
const stillShakeKeyframes: Keyframe[] = [{ opacity: 0.6 }, { opacity: 0.6 }];

export type TsumeReversiStoneDirection = {
  /** 縦・横・斜めに隣り合うマスを1歩と数えた遠さ。 */
  stepCount: number;
  angleDeg: number;
};

export function getTsumeReversiStoneDirection(
  fromCellIndex: number,
  toCellIndex: number,
): TsumeReversiStoneDirection {
  const from = getTsumeReversiCellPosition(fromCellIndex);
  const to = getTsumeReversiCellPosition(toCellIndex);
  const rows = to.row - from.row;
  const columns = to.column - from.column;
  return {
    stepCount: Math.max(Math.abs(rows), Math.abs(columns)),
    angleDeg: (Math.atan2(rows, columns) * 180) / Math.PI,
  };
}

export type TsumeReversiStoneFlip = {
  cellIndex: number;
  angleDeg: number;
  delayMs: number;
};

/** 置いた石から同じ遠さの石は、向きが違っても同時に裏返り始める。 */
export function listTsumeReversiStoneFlips({
  cellIndex: placedCellIndex,
  flipped,
}: TsumeReversiMove): TsumeReversiStoneFlip[] {
  return listTsumeReversiCells(flipped).map((cellIndex) => {
    const { stepCount, angleDeg } = getTsumeReversiStoneDirection(
      placedCellIndex,
      cellIndex,
    );
    return {
      cellIndex,
      angleDeg,
      delayMs: FLIP_START_MS + (stepCount - 1) * FLIP_STEP_MS,
    };
  });
}

/** 石を置いてから、最後の石が裏返り終わるまで。 */
export function getTsumeReversiFlipsDurationMs(move: TsumeReversiMove): number {
  return Math.max(
    ...listTsumeReversiStoneFlips(move).map(({ delayMs }) => delayMs + FLIP_MS),
  );
}

/** 石を置いてから、裏返りと、休みになった側の揺れを見せ終わるまで。 */
export function getTsumeReversiPlacementDurationMs(
  move: TsumeReversiMove,
  passedSide: TsumeReversiSide | null,
): number {
  return passedSide === null
    ? getTsumeReversiFlipsDurationMs(move)
    : PASS_SHAKE_START_MS + SHAKE_MS;
}

/** 円い石を、`angleDeg` の向きへ起こして寝かせたときの、真上から見た形。 */
export function getStoneTilt(angleDeg: number, width: number): string {
  return `rotate(${angleDeg}deg) scaleX(${width}) rotate(${-angleDeg}deg)`;
}

/** 石の裏の色を、`startMs` から `endMs` まで見せる。 */
export function showStoneBack(
  stone: Element,
  startMs: number,
  endMs: number,
): Animation | undefined {
  return stone
    .querySelector(stoneBackSelector)
    ?.animate?.([{ opacity: 1 }, { opacity: 1 }], {
      delay: startMs,
      duration: endMs - startMs,
    });
}

/**
 * 色が変わった後の石を、変わる前の色から裏返す。
 * 動きを減らす設定では、石を傾けずに、同じ順で色だけを替える。
 */
export function animateStoneFlip(
  stone: Element,
  { angleDeg, delayMs }: Pick<TsumeReversiStoneFlip, "angleDeg" | "delayMs">,
): Animation[] {
  const back = showStoneBack(stone, 0, delayMs + FLIP_MS / 2);
  const tilt = prefersReducedMotion()
    ? undefined
    : stone.animate?.(
        [
          {
            transform: getStoneTilt(angleDeg, 1),
            easing: MOTION_EASING.exit,
          },
          {
            transform: getStoneTilt(angleDeg, 0),
            easing: MOTION_EASING.enter,
          },
          { transform: getStoneTilt(angleDeg, 1) },
        ],
        { delay: delayMs, duration: FLIP_MS },
      );
  return [back, tilt].filter((animation) => animation !== undefined);
}

export function animateStonePlacement(stone: Element): Animation[] {
  const landing = prefersReducedMotion()
    ? undefined
    : stone.animate?.(placementKeyframes, {
        duration: PLACEMENT_MS,
        easing: MOTION_EASING.exit,
      });
  return landing ? [landing] : [];
}

/** 打てないことを、石が揺れて知らせる。 */
export function animateStoneShake(
  stone: Element,
  delayMs: number,
): Animation | undefined {
  return stone.animate?.(shakeKeyframes, {
    delay: delayMs,
    duration: SHAKE_MS,
    easing: MOTION_EASING.standard,
  });
}

/** 石を、囲みごと揺らす。動きを減らす設定では、薄くして戻すだけにする。 */
function animateStonePlaceShake(stone: Element, delayMs: number): Animation[] {
  const stonePlace = stone.parentElement;
  const shake =
    stonePlace &&
    (prefersReducedMotion()
      ? stonePlace.animate?.(stillShakeKeyframes, {
          delay: delayMs,
          duration: SHAKE_MS,
        })
      : animateStoneShake(stonePlace, delayMs));
  return shake ? [shake] : [];
}

/** 休みになった側の石が、盤の上で、打てずに揺れる。 */
export function animatePassedStone(cell: Element): Animation[] {
  const stone = cell.querySelector(stoneSelector);
  return stone ? animateStonePlaceShake(stone, PASS_SHAKE_START_MS) : [];
}

/**
 * 置けない空きマスでは石が触れて離れ、石のあるマスではその石が囲みごと揺れる。
 * 動きを減らす設定では、触れる石は出して消すだけ、揺れる石は薄くして戻すだけにする。
 */
export function animateStoneRejection(cell: Element): Animation[] {
  const stone = cell.querySelector(stoneSelector);
  if (stone) return animateStonePlaceShake(stone, 0);
  const rejection = cell
    .querySelector(rejectedStoneSelector)
    ?.animate?.(
      prefersReducedMotion() ? stillRejectionKeyframes : rejectionKeyframes,
      { duration: REJECTION_MS },
    );
  return rejection ? [rejection] : [];
}
