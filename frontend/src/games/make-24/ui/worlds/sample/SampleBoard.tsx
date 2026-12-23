import { useRef } from "react";

import {
  make24OperatorSymbols,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import {
  getSampleShift,
  SAMPLE_BOARD_HEIGHT,
  sampleOperatorRects,
  samplePlaceRects,
  sampleTargetRect,
  toSampleStyle,
} from "@/games/make-24/ui/worlds/sample/sample-layout";
import { useFinishWorldClear } from "@/games/make-24/ui/worlds/use-finish-world-clear";
import { useWorldEventEffect } from "@/games/make-24/ui/worlds/use-world-event-effect";
import { WorldCardButton } from "@/games/make-24/ui/worlds/WorldCardButton";
import { WorldNumber } from "@/games/make-24/ui/worlds/WorldNumber";
import { WorldOperatorButton } from "@/games/make-24/ui/worlds/WorldOperatorButton";
import type { Make24WorldProps } from "@/games/make-24/ui/worlds/world-contract";
import { cn } from "@/lib/utils";

const MERGE_MS = 260;
const CLEAR_TRAVEL_MS = 600;

export function SampleBoard(props: Make24WorldProps) {
  const { cards, selection, event, stuck, clearing, finished, reducedMotion } =
    props;
  const cardRefs = useRef(new Map<number, HTMLButtonElement>());
  const ghostRef = useRef<HTMLDivElement>(null);

  useFinishWorldClear(props);

  useWorldEventEffect(event, (current) => {
    if (reducedMotion) {
      return;
    }
    const animations: (Animation | undefined)[] = [];
    if (current.type === "merged") {
      const from = samplePlaceRects[current.firstIndex];
      const to = samplePlaceRects[current.secondIndex];
      if (from && to) {
        // 先に選んだ札が、後に選んだ札へ寄って重なる。
        animations.push(
          ghostRef.current?.animate(
            [
              { transform: "none", opacity: 1 },
              { transform: getSampleShift(from, to), opacity: 1, offset: 0.8 },
              { transform: getSampleShift(from, to), opacity: 0 },
            ],
            { duration: MERGE_MS, easing: "ease-in" },
          ),
        );
      }
      animations.push(
        cardRefs.current
          .get(current.secondIndex)
          ?.animate([{ scale: "1" }, { scale: "1.12" }, { scale: "1" }], {
            duration: MERGE_MS,
            delay: MERGE_MS * 0.7,
          }),
      );
    }
    if (current.type === "refused" || current.type === "divided-by-zero") {
      for (const card of cardRefs.current.values()) {
        animations.push(
          card.animate(
            [{ translate: "0" }, { translate: "2% 0" }, { translate: "0" }],
            { duration: 200 },
          ),
        );
      }
    }
    return () => {
      for (const animation of animations) {
        animation?.cancel();
      }
    };
  });

  const finishedRect = finished && samplePlaceRects[finished.cardIndex];

  return (
    // 幅は、画面の幅と高さのどちらにも収まる大きさにする。中の長さは、この幅に対する cqw で書く。
    <div
      className="[container-type:inline-size]"
      style={{
        width: `min(100cqw, 100cqh * ${100 / SAMPLE_BOARD_HEIGHT}, 40rem)`,
      }}
    >
      <div
        className="relative font-bold text-[#20242a]"
        style={{ height: `${SAMPLE_BOARD_HEIGHT}cqw` }}
      >
        <div
          role="img"
          aria-label={finished ? "24ができた" : "目標の24"}
          className={cn(
            "absolute flex flex-col items-center justify-center text-[14cqw] leading-none",
            clearing ? "bg-[#f2cf63]" : "bg-white",
          )}
          style={toSampleStyle(sampleTargetRect)}
        >
          24
          {finished && (
            <span className="mt-[1cqw] text-[5cqw]">
              {finished.card.expressionText}
            </span>
          )}
        </div>

        {samplePlaceRects.map((rect, index) => {
          const card = cards[index];
          return (
            card &&
            !clearing && (
              <WorldCardButton
                // biome-ignore lint/suspicious/noArrayIndexKey: 置き場所の番号がそのまま札の場所を表す
                key={index}
                index={index}
                ref={(element) => {
                  if (element) {
                    cardRefs.current.set(index, element);
                  }
                  return () => {
                    cardRefs.current.delete(index);
                  };
                }}
                className={cn(
                  "absolute flex flex-col items-center justify-center text-[16cqw] leading-none",
                  selection?.cardIndex === index
                    ? "bg-[#7fb2f0]"
                    : stuck
                      ? "bg-[#a9adb3]"
                      : "bg-[#c5ccd4]",
                )}
                style={toSampleStyle(rect)}
              >
                <WorldNumber value={card.value} />
                {card.expressionText && (
                  <span className="mt-[1cqw] text-[4.8cqw]">
                    {card.expressionText}
                  </span>
                )}
              </WorldCardButton>
            )
          );
        })}

        {event?.type === "merged" && !clearing && !reducedMotion && (
          <div
            key={event.id}
            ref={ghostRef}
            aria-hidden="true"
            className="pointer-events-none absolute flex items-center justify-center bg-[#7fb2f0] text-[16cqw] opacity-0"
            style={toSampleStyle(samplePlaceRects[event.firstIndex]!)}
          >
            <WorldNumber value={event.first.value} />
          </div>
        )}

        {clearing && finished && finishedRect && !reducedMotion && (
          <div
            aria-hidden="true"
            ref={(element) => {
              // できた札が目標の枠へ飛んで重なる。
              const travel = element?.animate(
                [
                  { transform: "none", opacity: 1 },
                  {
                    transform: getSampleShift(finishedRect, sampleTargetRect),
                    opacity: 1,
                    offset: 0.8,
                  },
                  {
                    transform: getSampleShift(finishedRect, sampleTargetRect),
                    opacity: 0,
                  },
                ],
                { duration: CLEAR_TRAVEL_MS, easing: "ease-in-out" },
              );
              return () => travel?.cancel();
            }}
            className="pointer-events-none absolute flex items-center justify-center bg-[#7fb2f0] text-[16cqw] opacity-0"
            style={toSampleStyle(finishedRect)}
          >
            <WorldNumber value={finished.card.value} />
          </div>
        )}

        {make24Operators.map((operator, index) => (
          <WorldOperatorButton
            key={operator}
            operator={operator}
            className={cn(
              "absolute flex items-center justify-center text-[9cqw] leading-none",
              selection === null && "opacity-50",
              selection?.operator === operator ? "bg-[#7fb2f0]" : "bg-white",
            )}
            style={toSampleStyle(sampleOperatorRects[index]!)}
          >
            {make24OperatorSymbols[operator]}
          </WorldOperatorButton>
        ))}
      </div>
    </div>
  );
}
