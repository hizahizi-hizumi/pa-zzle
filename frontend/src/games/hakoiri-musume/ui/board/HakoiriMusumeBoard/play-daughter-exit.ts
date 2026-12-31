import type { HakoiriMusumeExitSide } from "@/games/hakoiri-musume/puzzle/board";
import {
  DAUGHTER_EXIT_MS,
  getDaughterExitStartMs,
  REDUCED_MOTION_DAUGHTER_EXIT_MS,
} from "@/games/hakoiri-musume/ui/board/daughter-exit-timing";
import {
  animateClearChange,
  CLEAR_HOLD_MS,
  REDUCED_MOTION_CLEAR_HOLD_MS,
} from "@/games/play-motion";
import { playAnimations, prefersReducedMotion } from "@/lib/motion";

/**
 * 駒の後ろの端が箱の外形の端を越えるまで（`travelPercent`）出口の外へ動かして終える。箱の外へ出た分は、箱の外形で切り取られて
 * 見えなくなる。
 */
function getDaughterExitKeyframes(
  side: HakoiriMusumeExitSide,
  travelPercent: number,
): Keyframe[] {
  const axis = side === "top" || side === "bottom" ? "Y" : "X";
  const sign = side === "top" || side === "left" ? "-" : "";
  return [
    { transform: `translate${axis}(0)` },
    { transform: `translate${axis}(${sign}${travelPercent}%)` },
  ];
}
/** ゆるく動き出し、後ろの端が見えなくなるまで止まって見せない。 */
const DAUGHTER_EXIT_EASING = "cubic-bezier(0.4, 0, 0.65, 0.95)";

/**
 * 抜けていく1つの目標の駒。
 * - `element`: 目標の駒。
 * - `side`: 出口のある辺。駒はこの向きへ抜ける。
 * - `travelPercent`: 抜け切るまでに動かす距離（駒の見た目の、抜ける向きの長さに対する %）。
 */
export type DaughterExit = {
  element: HTMLElement | null;
  side: HakoiriMusumeExitSide;
  travelPercent: number;
};

/**
 * クリアした目標の駒を、`exits` の順に1つずつ出口の外へ出す。
 * 盤の外の操作 `controls` は、最初の駒が抜け始めるのと同時に消す。最後の駒が抜けた後に `onFinished` を呼ぶ。戻り値は演出を取り消す関数。
 * 演出の時刻は呼んだ時を始まりとして刻み、同じ時に `getDaughterExitStartMs`・`getDaughterLandingMs` で予約した音とずらさない。
 * 動きを減らす設定では、行き先に着いた目標の駒を動かさずに見せてから、箱から消して、空いた箱を見せてから呼ぶ。
 */
export function playDaughterExit(
  exits: readonly DaughterExit[],
  onFinished: () => void,
  controls: Element | null = null,
): () => void {
  if (prefersReducedMotion()) {
    return hideDaughtersWithoutMotion(
      exits.map((exit) => exit.element),
      onFinished,
    );
  }
  const lastingAnimations: Animation[] = [];
  return playAnimations({
    animate() {
      const animations: Animation[] = [];
      exits.forEach((exit, order) => {
        const { element, side, travelPercent } = exit;
        if (!element?.animate) {
          return;
        }
        const exitAnimation = element.animate(
          getDaughterExitKeyframes(side, travelPercent),
          {
            delay: getDaughterExitStartMs(order),
            duration: DAUGHTER_EXIT_MS,
            easing: DAUGHTER_EXIT_EASING,
            fill: "forwards",
          },
        );
        lastingAnimations.push(exitAnimation);
        animations.push(exitAnimation);
      });
      animations.push(...animateClearChange(controls, { opacity: 1 }, {}));
      startTogetherNow(animations);
      return animations;
    },
    completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
    reducedMotionHoldMs: 0,
    unanimatedHoldMs: 0,
    onFinished() {
      // 結果へ進むと演出を取り消すので、抜け切った姿を書き残し、結果の画面に替わるまでの間に駒が行き先へ戻って見えないようにする。
      for (const animation of lastingAnimations) {
        animation.commitStyles();
      }
      onFinished();
    },
  });
}

/**
 * 演出の始まりを、次の描画を待たずに今にそろえる。描画が遅れても、同じ時に予約した音と遅れた分だけずれることはなく、
 * 遅れた描画は進んだ姿から見せる。
 */
function startTogetherNow(animations: readonly Animation[]) {
  const now = performance.now();
  for (const animation of animations) {
    animation.startTime = now;
  }
}

/** 動きを減らす設定の演出。目標の駒を動かさず、止めたまま見せてから箱から消し、空いた箱を見せてから `onFinished` を呼ぶ。 */
function hideDaughtersWithoutMotion(
  elements: readonly (HTMLElement | null)[],
  onFinished: () => void,
): () => void {
  const hideTimer = window.setTimeout(() => {
    for (const element of elements) {
      if (element) {
        element.style.visibility = "hidden";
      }
    }
  }, REDUCED_MOTION_DAUGHTER_EXIT_MS);
  const finishTimer = window.setTimeout(
    onFinished,
    REDUCED_MOTION_CLEAR_HOLD_MS,
  );
  return function cancel() {
    window.clearTimeout(hideTimer);
    window.clearTimeout(finishTimer);
  };
}
