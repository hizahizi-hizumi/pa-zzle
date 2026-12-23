import {
  type KeyboardEvent as ReactKeyboardEvent,
  type WheelEvent as ReactWheelEvent,
  useLayoutEffect,
  useRef,
} from "react";

import { TutorialCue } from "@/components/TutorialCue";
import { useTouchTap } from "@/components/touch-tap";
import {
  listUnplacedNumberSnakeNumbers,
  type NumberSnakeBoard,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import { hasModifierKey } from "@/games/number-snake/ui/board/keyboard-input";
import { NumberSnakeBead } from "@/games/number-snake/ui/NumberSnakeBead";
import { getNumberPadScrollLeft } from "@/games/number-snake/ui/NumberSnakeNumberPad/number-pad-scroll";
import { numberSnakeToneStyle } from "@/games/number-snake/ui/number-snake-tone";
import { cn } from "@/lib/utils";

export type NumberSnakeNumberCue = {
  number: number;
  recallId: number | null;
};

type NumberSnakeNumberPadProps = {
  board: NumberSnakeBoard;
  numbers: NumberSnakeNumbers;
  selectedNumber: number | null;
  interactionDisabled: boolean;
  /** `beside-on-wide` は、広い画面では盤面の横に全部を並べ、置いた数字の場所は空けておく。 */
  placement?: "below" | "beside-on-wide";
  cue?: NumberSnakeNumberCue | null;
  onSelectNumber: (number: number) => void;
};

const numberSteps: Readonly<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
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
  cue = null,
  onSelectNumber,
}: NumberSnakeNumberPadProps) {
  const { getTapHandlers } = useTouchTap();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef(new Map<number, HTMLButtonElement>());
  const shownNumbersRef = useRef<NumberSnakeNumbers | null>(null);
  const beside = placement === "beside-on-wide";
  const unplacedNumbers = listUnplacedNumberSnakeNumbers(numbers);
  const unplaced = new Set(unplacedNumbers);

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

  function handleKeyDown(event: ReactKeyboardEvent<HTMLElement>): void {
    const step = numberSteps[event.key];
    if (
      interactionDisabled ||
      step === undefined ||
      selectedNumber === null ||
      hasModifierKey(event)
    ) {
      return;
    }
    event.preventDefault();
    const next =
      unplacedNumbers[unplacedNumbers.indexOf(selectedNumber) + step];
    if (next !== undefined) {
      onSelectNumber(next);
      buttonRefs.current.get(next)?.focus({ preventScroll: true });
    }
  }

  return (
    <div
      ref={scrollerRef}
      role="group"
      aria-label="置く数字"
      className={cn(
        "relative flex h-14 w-full touch-pan-x select-none items-center gap-1 overflow-x-auto overscroll-x-contain rounded-full bg-(--bead-tray) px-2 shadow-[inset_0_2px_4px_rgb(70_45_10/0.35)] [-webkit-touch-callout:none] [scrollbar-width:none]",
        beside &&
          "lg:h-auto lg:flex-wrap lg:content-start lg:rounded-[1.75rem] lg:p-3",
      )}
      style={numberSnakeToneStyle}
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
                <span className="size-5 rounded-full bg-(--bead-hollow) shadow-[inset_0_1px_2px_rgb(70_45_10/0.4)]" />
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
            className="relative size-11 shrink-0 rounded-full text-lg outline-none focus-visible:outline-3 focus-visible:outline-(--bead-focus)"
            {...getTapHandlers(() => onSelectNumber(number))}
          >
            <NumberSnakeBead
              number={number}
              given={false}
              separated={false}
              ringed={selected}
            />
            {cue?.number === number && (
              <TutorialCue
                kind="pointer"
                placement="center"
                recallId={cue.recallId}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
