import { useLayoutEffect, useRef } from "react";

import { TutorialCue } from "@/components/TutorialCue";
import { useTouchTap } from "@/components/touch-tap";
import {
  listUnplacedNumberSnakeNumbers,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import { numberSnakeToneStyle } from "@/games/number-snake/ui/number-snake-tone";
import { cn } from "@/lib/utils";

export type NumberSnakeNumberCue = {
  number: number;
  recallId: number | null;
};

type NumberSnakeNumberPadProps = {
  numbers: NumberSnakeNumbers;
  selectedNumber: number | null;
  interactionDisabled: boolean;
  cue?: NumberSnakeNumberCue | null;
  onSelectNumber: (number: number) => void;
};

export function NumberSnakeNumberPad({
  numbers,
  selectedNumber,
  interactionDisabled,
  cue = null,
  onSelectNumber,
}: NumberSnakeNumberPadProps) {
  const { getTapHandlers } = useTouchTap();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);
  const unplacedNumbers = listUnplacedNumberSnakeNumbers(numbers);

  // 並びから数字が抜けた後の位置に合わせるので、選んだ数字だけでなく並びが変わったときも送る。
  // biome-ignore lint/correctness/useExhaustiveDependencies: 送る位置は描いた後のボタンの位置から測る
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const selected = selectedRef.current;
    if (scroller && selected) {
      scroller.scrollLeft =
        selected.offsetLeft - (scroller.clientWidth - selected.offsetWidth) / 2;
    }
  }, [selectedNumber, numbers]);

  return (
    <div
      ref={scrollerRef}
      role="group"
      aria-label="置く数字"
      // 端の数字も真ん中へ送れるよう、両端にボタンの半分を除いた幅の余白を置く。
      className="relative flex h-14 w-full touch-pan-x select-none items-center gap-2 overflow-x-auto overscroll-x-contain px-[calc(50%-22px)] [-webkit-touch-callout:none] [scrollbar-width:none]"
      style={numberSnakeToneStyle}
    >
      {unplacedNumbers.map((number) => {
        const selected = number === selectedNumber;
        return (
          <button
            key={number}
            ref={selected ? selectedRef : undefined}
            type="button"
            aria-pressed={selected}
            disabled={interactionDisabled}
            className={cn(
              "relative flex size-11 shrink-0 items-center justify-center rounded-full font-bold font-sans text-lg tabular-nums leading-none outline-none focus-visible:outline-3 focus-visible:outline-(--bead-focus) focus-visible:outline-offset-1",
              selected
                ? "bg-(--bead-cord) text-(--bead-given)"
                : "bg-(--bead-placed) text-(--bead-placed-ink)",
            )}
            {...getTapHandlers(() => onSelectNumber(number))}
          >
            {number}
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
