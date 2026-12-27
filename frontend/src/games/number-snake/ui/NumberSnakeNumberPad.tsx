import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type WheelEvent as ReactWheelEvent,
  useLayoutEffect,
  useRef,
} from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { useTouchTap } from "@/components/touch-tap";
import {
  listUnplacedNumberSnakeNumbers,
  type NumberSnakeBoard,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import { hasModifierKey } from "@/games/number-snake/ui/board/keyboard-input";
import { findNumberInAdjacentRow } from "@/games/number-snake/ui/NumberSnakeNumberPad/adjacent-row-number";
import { NumberSnakePadNumber } from "@/games/number-snake/ui/NumberSnakeNumberPad/NumberSnakePadNumber";
import {
  getNumberPadGap,
  getNumberPadScrollLeft,
} from "@/games/number-snake/ui/NumberSnakeNumberPad/number-pad-scroll";
import { numberSnakeToneStyle } from "@/games/number-snake/ui/number-snake-tone";
import { cn } from "@/lib/utils";

type NumberSnakeNumberPadProps = {
  board: NumberSnakeBoard;
  numbers: NumberSnakeNumbers;
  selectedNumber: number | null;
  interactionDisabled: boolean;
  /** `beside-on-wide` は、広い画面では盤面の横に全部を並べ、置いた数字の場所は空けておく。 */
  placement?: "below" | "beside-on-wide";
  /** 押しを数字へ通す物にする。数字の下へはみ出しても切れない。 */
  numberOverlays?: ReadonlyMap<number, ReactNode>;
  onSelectNumber: (number: number) => void;
};

const numberSteps: Readonly<Record<string, 1 | -1>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
};

const rowSteps: Readonly<Record<string, 1 | -1>> = {
  ArrowUp: -1,
  ArrowDown: 1,
};

/** 縦のホイールしか無いマウスでも、横に並んだ数字を送れるようにする。 */
function scrollByWheel(event: ReactWheelEvent<HTMLElement>): void {
  if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
    event.currentTarget.scrollLeft += event.deltaY;
  }
}

export function NumberSnakeNumberPad({
  board,
  numbers,
  selectedNumber,
  interactionDisabled,
  placement = "below",
  numberOverlays,
  onSelectNumber,
}: NumberSnakeNumberPadProps) {
  const { getTapHandlers } = useTouchTap();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef(new Map<number, HTMLButtonElement>());
  const shownNumbersRef = useRef<NumberSnakeNumbers | null>(null);
  const beside = placement === "beside-on-wide";
  const unplacedNumbers = listUnplacedNumberSnakeNumbers(numbers);
  const unplaced = new Set(unplacedNumbers);

  // 選んでいる数字の位置は間隔で決まるので、送る前に測る。
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) {
      return;
    }
    const element = scroller;
    function fitGap(): void {
      element.style.setProperty(
        "--number-pad-gap",
        `${getNumberPadGap(element.clientWidth)}px`,
      );
    }
    fitGap();
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(fitGap);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const numbersChanged = shownNumbersRef.current !== numbers;
    shownNumbersRef.current = numbers;
    const scroller = scrollerRef.current;
    const selected =
      selectedNumber === null ? null : buttonRefs.current.get(selectedNumber);
    if (scroller && selected) {
      scroller.scrollLeft = getNumberPadScrollLeft({
        scrollLeft: scroller.scrollLeft,
        viewWidth: scroller.clientWidth,
        numberLeft: selected.offsetLeft,
        numberWidth: selected.offsetWidth,
        numbersChanged,
      });
    }
  }, [selectedNumber, numbers]);

  function findNumberByKey(key: string, from: number): number | null {
    const step = numberSteps[key];
    if (step !== undefined) {
      return unplacedNumbers[unplacedNumbers.indexOf(from) + step] ?? null;
    }
    const rowStep = rowSteps[key];
    return rowStep === undefined
      ? null
      : findNumberInAdjacentRow(
          [...buttonRefs.current].map(([number, button]) => ({
            number,
            left: button.offsetLeft,
            top: button.offsetTop,
          })),
          from,
          rowStep,
        );
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLElement>): void {
    const next =
      interactionDisabled || selectedNumber === null || hasModifierKey(event)
        ? null
        : findNumberByKey(event.key, selectedNumber);
    if (next === null) {
      return;
    }
    event.preventDefault();
    onSelectNumber(next);
    buttonRefs.current.get(next)?.focus({ preventScroll: true });
  }

  return (
    <div
      className={cn("h-14 w-full", beside && "lg:h-auto")}
      style={numberSnakeToneStyle}
    >
      <div
        ref={scrollerRef}
        role="group"
        aria-label="並んだ数字"
        className={cn(
          "relative flex touch-manipulation select-none items-center gap-(--number-pad-gap) overflow-x-auto overscroll-x-contain px-4 [-webkit-touch-callout:none] [scrollbar-width:none]",
          // 横へ送るために切り落とす範囲を、数字の下へはみ出す物の分だけ下へ広げる。
          numberOverlays ? "h-[calc(100%+1.25rem)] pb-5" : "h-full",
          // 画面の端まで続かない並びでは、数字が途中で切り落とされて見えないよう、端で薄れさせる。
          !beside &&
            "[mask-image:linear-gradient(to_right,transparent,black_1rem,black_calc(100%-2.25rem),transparent)]",
          beside &&
            "lg:h-auto lg:flex-wrap lg:content-start lg:gap-1 lg:overflow-visible lg:p-3",
        )}
        onKeyDown={handleKeyDown}
        onWheel={scrollByWheel}
      >
        {listUnplacedNumberSnakeNumbers(board.givens).map((number) => {
          if (!unplaced.has(number)) {
            return (
              beside && (
                <span
                  key={number}
                  aria-hidden="true"
                  className="hidden size-11 shrink-0 items-center justify-center lg:flex"
                >
                  <span
                    className={cn("size-9 rounded-full", playPartStyles.slot)}
                  />
                </span>
              )
            );
          }
          const selected = number === selectedNumber;
          return (
            <button
              key={number}
              ref={(element) => {
                if (element) {
                  buttonRefs.current.set(number, element);
                } else {
                  buttonRefs.current.delete(number);
                }
              }}
              type="button"
              aria-label={String(number)}
              aria-pressed={selected}
              tabIndex={selected ? 0 : -1}
              disabled={interactionDisabled}
              className={cn(
                "group relative h-14 w-12 shrink-0 outline-none",
                beside && "lg:size-11",
              )}
              {...getTapHandlers(() => onSelectNumber(number))}
            >
              <NumberSnakePadNumber
                number={number}
                selected={selected}
                fillsButton={beside}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 inset-ring-(--snake-focus) group-focus-visible:inset-ring-3"
              />
              {numberOverlays?.get(number)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
