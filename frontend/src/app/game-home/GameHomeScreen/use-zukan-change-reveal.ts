import { type RefObject, useEffect, useRef, useState } from "react";
import {
  findZukanFollowScrollTop,
  findZukanHeaviestStamp,
  findZukanRevealScrollTop,
  groupZukanStampSlots,
  isZukanSpanInView,
  isZukanStampTargetVisible,
  joinZukanVerticalSpans,
  listZukanFirstShownIndices,
  planZukanStamps,
  readZukanStamp,
  type ZukanChangeAppearance,
  type ZukanVerticalSpan,
} from "@/app/game-home/GameHomeScreen/zukan-change-reveal";
import {
  createZukanStampEffectLayer,
  findZukanStampParts,
  playZukanStamp,
  type ZukanStampTarget,
} from "@/app/game-home/GameHomeScreen/zukan-stamp-effects";
import { zukanStampSounds } from "@/app/game-home/GameHomeScreen/zukan-stamp-sound";
import { isZukanPieceHeldOver } from "@/features/zukan/ui/zukan-held-piece";
import type { DifficultyLevel } from "@/games/difficulty";
import { prepareSoundEffects } from "@/lib/audio/sound-effects";
import { afterScreenTransition } from "@/lib/screen-transition";

export type ZukanStampProgress = {
  startedSlotCount: number;
  landedSlotCount: number;
};

type ProgressState = ZukanStampProgress & { difficulty: DifficultyLevel };

const notStarted: ZukanStampProgress = {
  startedSlotCount: 0,
  landedSlotCount: 0,
};

const SHEET_SCROLL_DURATION_MS = 220;
/** 選んで開いた問題のピースがはまり切るのを見せてから、ほかの変化へ送る。 */
const FIRST_PIECE_SETTLE_MS = 300;
const TAP_SLOP_PX = 10;
const SKIP_TAP_CLICK_WAIT_MS = 600;

function cancelNothing() {}

function suppressNextClick(): () => void {
  function swallow(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    stop();
  }
  function stop() {
    document.removeEventListener("click", swallow, true);
    document.removeEventListener("pointerdown", stop, true);
    window.clearTimeout(timer);
  }
  document.addEventListener("click", swallow, true);
  document.addEventListener("pointerdown", stop, true);
  const timer = window.setTimeout(stop, SKIP_TAP_CLICK_WAIT_MS);
  return stop;
}

function readSpan(element: Element): ZukanVerticalSpan {
  const { top, bottom } = element.getBoundingClientRect();
  return { top, bottom };
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

type SheetScrollConditions = {
  isReached: () => boolean;
  isInterrupted: () => boolean;
};

function scrollSheet(
  scroller: HTMLElement,
  top: number | null,
  onSettled: () => void,
  { isReached, isInterrupted }: SheetScrollConditions,
): () => void {
  const maxTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
  const from = scroller.scrollTop;
  const to = top === null ? from : Math.min(top, maxTop);
  if (Math.abs(to - from) < 1) {
    onSettled();
    return cancelNothing;
  }
  let frame = 0;
  let startedAt: number | null = null;
  function step(now: number) {
    if (isInterrupted()) {
      onSettled();
      return;
    }
    startedAt ??= now;
    const progress = Math.min(1, (now - startedAt) / SHEET_SCROLL_DURATION_MS);
    scroller.scrollTop = from + (to - from) * easeInOutCubic(progress);
    if (progress >= 1 || isReached()) {
      onSettled();
      return;
    }
    frame = window.requestAnimationFrame(step);
  }
  frame = window.requestAnimationFrame(step);
  return function cancel() {
    window.cancelAnimationFrame(frame);
  };
}

function findSquare(scroller: HTMLElement, index: number): Element | null {
  return scroller.querySelector(`[data-index="${index}"]`);
}

function findSquaresSpan(
  scroller: HTMLElement,
  indices: readonly number[],
): ZukanVerticalSpan | null {
  return joinZukanVerticalSpans(
    indices.flatMap((index) => {
      const square = findSquare(scroller, index);
      return square ? [readSpan(square)] : [];
    }),
  );
}

function findChangesScrollTop(
  scroller: HTMLElement,
  indices: readonly number[],
): number | null {
  const span = findSquaresSpan(scroller, [
    Math.min(...indices),
    Math.max(...indices),
  ]);
  return span === null
    ? null
    : findZukanRevealScrollTop(
        scroller.getBoundingClientRect(),
        scroller.scrollTop,
        span,
      );
}

function scrollToDetailSquare(
  scroller: HTMLElement,
  detailProblemIndex: number | null,
): void {
  if (detailProblemIndex !== null) {
    jumpToSquares(scroller, [detailProblemIndex]);
  }
}

function jumpToSquares(
  scroller: HTMLElement,
  indices: readonly number[],
): void {
  const top = findChangesScrollTop(scroller, indices);
  if (top !== null) {
    scroller.scrollTop = top;
  }
}

type StampRunCallbacks = {
  onProgress: (progress: ZukanStampProgress) => void;
  onEnd: () => void;
  onSkippedByTap: (target: EventTarget | null) => void;
  isClickThroughTarget: (target: EventTarget | null) => boolean;
};

function runZukanStamps(
  scroller: HTMLElement,
  indices: readonly number[],
  detailProblemIndex: number | null,
  {
    onProgress,
    onEnd,
    onSkippedByTap,
    isClickThroughTarget,
  }: StampRunCallbacks,
): () => void {
  const slots = groupZukanStampSlots(indices);
  const { slotStartMs } = planZukanStamps(
    slots.map((slotIndices) =>
      slotIndices.flatMap((index) => {
        const square = findSquare(scroller, index);
        const stamp = square ? readZukanStamp(square) : null;
        return stamp ? [stamp] : [];
      }),
    ),
  );
  const effectLayer = createZukanStampEffectLayer(scroller);
  const timers = new Set<number>();
  const cancels: (() => void)[] = [];
  const pointerStarts = new Map<number, { x: number; y: number }>();
  let progress = notStarted;
  let runningStampCount = 0;
  let followsScroll = true;
  let stopped = false;

  function wait(delayMs: number, then: () => void) {
    if (stopped) {
      return;
    }
    const timer = window.setTimeout(function elapse() {
      timers.delete(timer);
      then();
    }, delayMs);
    timers.add(timer);
  }
  function scrollThen(
    top: number | null,
    then: () => void,
    isReached: () => boolean = () => false,
  ) {
    if (!stopped) {
      cancels.push(
        scrollSheet(scroller, top, then, {
          isReached,
          isInterrupted: () => !followsScroll,
        }),
      );
    }
  }
  function report(next: ZukanStampProgress) {
    progress = next;
    onProgress(next);
  }
  function end() {
    if (!stopped) {
      stop();
      onEnd();
    }
  }
  // 押している途中で終えると、飛ばそうとしたタップが、その下のマスを選ぶ操作として届く。
  let endsOnRelease = false;
  function skipToEnd() {
    scrollToDetailSquare(scroller, detailProblemIndex);
    end();
  }
  function endAfterRelease() {
    if (pointerStarts.size > 0) {
      endsOnRelease = true;
    } else {
      end();
    }
  }
  function endIfReleased() {
    if (endsOnRelease && pointerStarts.size === 0) {
      end();
    }
  }
  function endIfDone() {
    if (progress.startedSlotCount !== slots.length || runningStampCount > 0) {
      return;
    }
    const top =
      detailProblemIndex === null || !followsScroll
        ? null
        : findChangesScrollTop(scroller, [detailProblemIndex]);
    if (top === null) {
      endAfterRelease();
    } else {
      scrollThen(top, endAfterRelease);
    }
  }
  // 見えていないマスの回はすぐ着くので、前の回より先に着くことがある。前の回が着くまでは数え上げない。
  const landedSlots = new Set<number>();
  function land(slot: number) {
    if (stopped) {
      return;
    }
    landedSlots.add(slot);
    let landedSlotCount = progress.landedSlotCount;
    while (landedSlots.has(landedSlotCount)) {
      landedSlotCount += 1;
    }
    if (landedSlotCount !== progress.landedSlotCount) {
      report({ ...progress, landedSlotCount });
    }
  }

  function stampSlot(slot: number) {
    if (stopped) {
      return;
    }
    const view = scroller.getBoundingClientRect();
    const targets = (slots[slot] ?? []).flatMap((index): ZukanStampTarget[] => {
      const square = findSquare(scroller, index);
      if (square === null || !isZukanSpanInView(view, readSpan(square))) {
        return [];
      }
      const parts = findZukanStampParts(square);
      const stamp = readZukanStamp(square);
      return parts && stamp ? [{ square, parts, stamp }] : [];
    });
    const soundTarget = findZukanHeaviestStamp(
      targets.map(({ stamp }) => stamp),
    );
    report({ ...progress, startedSlotCount: slot + 1 });
    let landingCount = targets.length;
    runningStampCount += targets.length;
    if (landingCount === 0) {
      land(slot);
    }
    targets.forEach((target, order) => {
      cancels.push(
        playZukanStamp(target, {
          layer: effectLayer,
          playsSound: order === soundTarget,
          onLanded() {
            landingCount -= 1;
            if (landingCount === 0) {
              land(slot);
            }
          },
          onFinished() {
            runningStampCount -= 1;
            endIfDone();
          },
        }),
      );
    });
    const nextSlot = slot + 1;
    if (nextSlot < slots.length) {
      const intervalMs =
        (slotStartMs[nextSlot] ?? 0) - (slotStartMs[slot] ?? 0);
      const leavesFirstPiece = slot === 0 && indices[0] === detailProblemIndex;
      wait(intervalMs + (leavesFirstPiece ? FIRST_PIECE_SETTLE_MS : 0), () =>
        followThenStamp(nextSlot),
      );
    }
    endIfDone();
  }

  function followThenStamp(slot: number) {
    const slotIndices = slots[slot] ?? [];
    const next = findSquaresSpan(scroller, slotIndices);
    const restIndices = slots.slice(slot).flat();
    const rest = findSquaresSpan(scroller, [
      Math.min(...restIndices),
      Math.max(...restIndices),
    ]);
    const top =
      followsScroll && next && rest
        ? findZukanFollowScrollTop(
            scroller.getBoundingClientRect(),
            scroller.scrollTop,
            next,
            rest,
          )
        : null;
    // 追うスクロールは、止まるのを待たずに次のマスが見えたところで押し、押す間隔を空けすぎない。
    scrollThen(
      top,
      () => stampSlot(slot),
      () => {
        const nextNow = findSquaresSpan(scroller, slotIndices);
        return (
          nextNow !== null &&
          isZukanStampTargetVisible(scroller.getBoundingClientRect(), nextNow)
        );
      },
    );
  }

  function handlePointerDown(event: PointerEvent) {
    followsScroll = false;
    pointerStarts.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }
  function handlePointerUp(event: PointerEvent) {
    const start = pointerStarts.get(event.pointerId);
    pointerStarts.delete(event.pointerId);
    if (
      start &&
      Math.hypot(event.clientX - start.x, event.clientY - start.y) < TAP_SLOP_PX
    ) {
      onSkippedByTap(event.target);
      if (isClickThroughTarget(event.target)) {
        // クリックが届く前に終えると、押した操作の上に問題の詳細が重なり、詳細の側が押される。
        wait(SKIP_TAP_CLICK_WAIT_MS, skipToEnd);
      } else {
        skipToEnd();
      }
    }
    endIfReleased();
  }
  function handlePointerCancel(event: PointerEvent) {
    pointerStarts.delete(event.pointerId);
    endIfReleased();
  }
  function stopFollowingScroll() {
    followsScroll = false;
  }
  const listeners = [
    ["pointerdown", handlePointerDown],
    ["pointerup", handlePointerUp],
    ["pointercancel", handlePointerCancel],
    ["wheel", stopFollowingScroll],
    ["keydown", skipToEnd],
  ] as const;

  function stop() {
    stopped = true;
    for (const timer of timers) {
      window.clearTimeout(timer);
    }
    for (const cancel of cancels) {
      cancel();
    }
    for (const [type, listener] of listeners) {
      document.removeEventListener(type, listener as EventListener, true);
    }
    effectLayer.remove();
  }

  for (const [type, listener] of listeners) {
    document.addEventListener(type, listener as EventListener, true);
  }
  let isHeld = false;
  let isScrolled = false;
  function startWhenReady() {
    if (isHeld && isScrolled) {
      stampSlot(0);
    }
  }
  const firstSquare = findSquare(scroller, indices[0] ?? 0);
  // 運ばれてきたピースが上で待っているマスは、間を置かずに落とす。
  const isCarriedIn = firstSquare !== null && isZukanPieceHeldOver(firstSquare);
  wait(isCarriedIn ? 0 : (slotStartMs[0] ?? 0), () => {
    isHeld = true;
    startWhenReady();
  });
  scrollThen(
    findChangesScrollTop(scroller, listZukanFirstShownIndices(indices)),
    () => {
      isScrolled = true;
      startWhenReady();
    },
  );

  return stop;
}

type ZukanChangeRevealOptions = {
  difficulty: DifficultyLevel | null;
  appearance: ZukanChangeAppearance;
  changeIndicesInStampOrder: readonly number[];
  detailProblemIndex: number | null;
  scrollerRef: RefObject<HTMLElement | null>;
  isClickThroughTarget: (target: EventTarget | null) => boolean;
  onShown: (
    difficulty: DifficultyLevel,
    appearance: ZukanChangeAppearance,
  ) => void;
};

export function useZukanChangeReveal(
  options: ZukanChangeRevealOptions,
): ZukanStampProgress {
  const { difficulty, appearance, changeIndicesInStampOrder, scrollerRef } =
    options;
  const [progress, setProgress] = useState<ProgressState | null>(null);
  const latest = useRef(options);
  const stopSuppressingClick = useRef(cancelNothing);

  // 押す位置と知らせる先は、押している途中で描き直されても演出をやり直さないよう、最後に描いた値を読む。
  useEffect(() => {
    latest.current = options;
  });

  useEffect(() => {
    prepareSoundEffects(zukanStampSounds);
  }, []);

  // 飛ばしたタップに続くクリックは演出を終えたあとに届くので、演出ではなく画面を離れるまで待つ。
  useEffect(
    () =>
      function stopWaitingClick() {
        stopSuppressingClick.current();
      },
    [],
  );

  const changeCount = changeIndicesInStampOrder.length;
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (difficulty === null || scroller === null || changeCount === 0) {
      return;
    }
    const revealingDifficulty = difficulty;
    const { changeIndicesInStampOrder: indices, detailProblemIndex } =
      latest.current;
    function notifyShown() {
      latest.current.onShown(revealingDifficulty, appearance);
    }

    if (appearance === "marked") {
      jumpToSquares(scroller, indices);
      scrollToDetailSquare(scroller, detailProblemIndex);
      notifyShown();
      return;
    }

    // 画面の行き来の動きと重ねると、どちらも読み取れなくなるので、行き来の動きが終わってから押し始める。
    let stop = cancelNothing;
    const cancelWaiting = afterScreenTransition(function startStamps() {
      stop = runStamps(scroller, indices);
    });
    return function stopStamps() {
      cancelWaiting();
      stop();
      setProgress(null);
    };

    function runStamps(
      target: HTMLElement,
      stampIndices: typeof indices,
    ): () => void {
      return runZukanStamps(target, stampIndices, detailProblemIndex, {
        onProgress(next) {
          setProgress({ ...next, difficulty: revealingDifficulty });
        },
        onEnd: notifyShown,
        onSkippedByTap(target) {
          stopSuppressingClick.current();
          // 演出を飛ばすためのタップで別の操作が誤って起きないよう、必要な場合は続くクリックを捨てる。
          stopSuppressingClick.current = latest.current.isClickThroughTarget(
            target,
          )
            ? cancelNothing
            : suppressNextClick();
        },
        isClickThroughTarget: (target) =>
          latest.current.isClickThroughTarget(target),
      });
    }
  }, [difficulty, appearance, changeCount, scrollerRef]);

  return progress !== null && progress.difficulty === difficulty
    ? progress
    : notStarted;
}
