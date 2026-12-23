import { useLayoutEffect, useRef } from "react";

import { make24Operators } from "@/games/make-24/puzzle/operator";
import { useFinishWorldClear } from "@/games/make-24/ui/worlds/use-finish-world-clear";
import { useWorldEventEffect } from "@/games/make-24/ui/worlds/use-world-event-effect";
import { WorldCardButton } from "@/games/make-24/ui/worlds/WorldCardButton";
import type { Make24WorldProps } from "@/games/make-24/ui/worlds/world-contract";
import { PointLever } from "@/games/make-24/ui/worlds/world-e/PointLever";
import { Signal } from "@/games/make-24/ui/worlds/world-e/Signal";
import {
  BufferStop,
  StopMark,
  TargetPlate,
  Track,
  TransferTable,
} from "@/games/make-24/ui/worlds/world-e/Track";
import { Train } from "@/games/make-24/ui/worlds/world-e/Train";
import { yardColors } from "@/games/make-24/ui/worlds/world-e/yard-colors";
import {
  getStuckRect,
  LANE_HEIGHT,
  LANE_PITCH,
  leverRects,
  placeRects,
  stopRect,
  toYardStyle,
  WAGON_WIDTH,
  YARD_BOARD_HEIGHT,
  YARD_LANES_HEIGHT,
} from "@/games/make-24/ui/worlds/world-e/yard-layout";
import {
  animateBump,
  animateDeparture,
  animateMerge,
  animateMissedCoupling,
  animateRattle,
  animateUndo,
  GO_MS,
  showRefusal,
} from "@/games/make-24/ui/worlds/world-e/yard-motion";

/** 動きを減らす設定で、つながらなかった2両と、倒れないレバーの色を変えておく長さ。 */
const MISSED_COUPLING_MS = 700;
const LOCKED_MS = 300;

export function YardBoard(props: Make24WorldProps) {
  const { cards, selection, event, stuck, clearing, finished, reducedMotion } =
    props;
  const trainRefs = useRef(new Map<number, HTMLButtonElement>());
  const headRefs = useRef(new Map<string, HTMLSpanElement>());
  const firstRef = useRef<HTMLDivElement>(null);
  const secondRef = useRef<HTMLDivElement>(null);
  const leadRef = useRef<HTMLDivElement>(null);
  const consistRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  useFinishWorldClear(props);

  const getRect = (index: number) =>
    stuck ? getStuckRect(index) : placeRects[index]!;

  useWorldEventEffect(event, (current) => {
    const trains = trainRefs.current;
    const animations: (Animation | undefined)[] = [];
    switch (current.type) {
      case "merged":
        if (!reducedMotion) {
          animations.push(
            ...animateMerge(current, getRect(current.secondIndex), {
              first: firstRef.current,
              second: secondRef.current,
              lead: leadRef.current,
              consist: consistRef.current,
            }),
          );
          if (stuck) {
            animations.push(animateBump(trains.get(current.secondIndex)));
          }
        }
        break;
      case "undone":
        if (!reducedMotion) {
          animations.push(
            ...animateUndo(
              current,
              trains.get(current.firstIndex),
              trains.get(current.secondIndex),
            ),
          );
        }
        break;
      case "divided-by-zero": {
        const first = trains.get(current.firstIndex);
        const second = trains.get(current.secondIndex);
        animations.push(
          ...(reducedMotion
            ? [first, second].map((train) =>
                showRefusal(train, MISSED_COUPLING_MS),
              )
            : animateMissedCoupling(current, first, second)),
        );
        break;
      }
      case "refused": {
        // 貨車を選ぶまで、レバーは固定されていて倒れない。
        const targets =
          current.reason === "last-card" ? trains : headRefs.current;
        for (const target of targets.values()) {
          animations.push(
            reducedMotion
              ? showRefusal(target, LOCKED_MS)
              : animateRattle(target),
          );
        }
        break;
      }
      case "restarted":
        break;
    }
    return () => {
      for (const animation of animations) {
        animation?.cancel();
      }
    };
  });

  const departing = clearing && finished !== null;
  const departingIndex = departing ? finished.cardIndex : null;
  // 描き直しで流れ直さないよう、出発する車両が決まったときに1回だけ流す。
  useLayoutEffect(() => {
    if (departingIndex === null || reducedMotion) {
      return;
    }
    const animations = animateDeparture(
      departingIndex,
      trainRefs.current.get(departingIndex),
      tableRef.current,
    );
    return () => {
      for (const animation of animations) {
        animation?.cancel();
      }
    };
  }, [departingIndex, reducedMotion]);

  return (
    <div
      className="[container-type:inline-size]"
      style={{
        width: `min(100cqw, 100cqh * ${100 / YARD_BOARD_HEIGHT}, 40rem)`,
      }}
    >
      <div className="relative" style={{ height: `${YARD_BOARD_HEIGHT}cqw` }}>
        {/* 線路は画面の端まで延ばす。 */}
        <div
          className="pointer-events-none absolute overflow-hidden"
          style={{
            left: "calc(50cqw - 50vw)",
            width: "100vw",
            top: "-3cqw",
            height: `${YARD_LANES_HEIGHT + 3}cqw`,
          }}
        >
          <div className="absolute inset-x-0 top-[3cqw]">
            <div
              className="absolute inset-x-0"
              style={{
                top: `${-(LANE_PITCH - LANE_HEIGHT) / 2 - 2}cqw`,
                height: `${LANE_PITCH + 2}cqw`,
                backgroundColor: yardColors.sunlit,
                opacity: departing ? 1 : 0,
                transition:
                  departing && !reducedMotion
                    ? `opacity 120ms ${GO_MS}ms`
                    : "none",
              }}
            />
            {[0, 1, 2].map((lane) => (
              <Track key={lane} top={LANE_PITCH * lane} />
            ))}
          </div>
          <div
            className="absolute top-[3cqw]"
            style={{ left: "calc(50vw - 50cqw)", width: "100cqw" }}
          >
            <div
              role="img"
              aria-label={finished ? "24ができた" : "目標の24"}
              className="absolute inset-x-0 top-0"
              style={{ height: `${LANE_HEIGHT}cqw` }}
            >
              <TargetPlate />
              <StopMark />
              <Signal going={departing} reducedMotion={reducedMotion} />
            </div>

            {stuck &&
              cards.map((card, index) => {
                const { left, top } = getStuckRect(index);
                return (
                  card && (
                    <BufferStop
                      // biome-ignore lint/suspicious/noArrayIndexKey: 残った1本の列車の場所を表す
                      key={index}
                      left={left + WAGON_WIDTH}
                      top={top}
                    />
                  )
                );
              })}

            {departingIndex !== null && !reducedMotion && (
              <TransferTable
                ref={tableRef}
                top={placeRects[departingIndex]!.top}
              />
            )}

            {event?.type === "merged" &&
              !reducedMotion &&
              (
                [
                  [event.first, event.firstIndex, firstRef],
                  [event.second, event.secondIndex, secondRef],
                ] as const
              ).map(([card, index, ref]) => (
                <div
                  key={`${event.id}-${index}`}
                  ref={ref}
                  aria-hidden="true"
                  className="absolute z-3 origin-top-left opacity-0"
                  style={toYardStyle(placeRects[index]!)}
                >
                  <Train card={card} state="idle" />
                </div>
              ))}

            {cards.map((card, index) => {
              if (!card) {
                return null;
              }
              const newest =
                event?.type === "merged" && event.secondIndex === index;
              return (
                <WorldCardButton
                  // biome-ignore lint/suspicious/noArrayIndexKey: 置き場所の番号がそのまま車両を表す
                  key={index}
                  index={index}
                  ref={(element) => {
                    if (element) {
                      trainRefs.current.set(index, element);
                    }
                    return () => {
                      trainRefs.current.delete(index);
                    };
                  }}
                  className="pointer-events-auto absolute origin-top-left"
                  style={{
                    ...toYardStyle(
                      departing && reducedMotion ? stopRect : getRect(index),
                    ),
                    zIndex: newest ? 2 : 0,
                  }}
                >
                  <Train
                    card={card}
                    state={
                      stuck
                        ? "rest"
                        : selection?.cardIndex === index && !departing
                          ? "selected"
                          : "idle"
                    }
                    lit={departing}
                    leadRef={newest ? leadRef : undefined}
                    consistRef={newest ? consistRef : undefined}
                  />
                </WorldCardButton>
              );
            })}
          </div>
        </div>

        <div style={{ color: yardColors.ink }}>
          {make24Operators.map((operator, index) => (
            <PointLever
              key={operator}
              operator={operator}
              rect={leverRects[index]!}
              locked={selection === null || stuck || clearing}
              thrown={selection?.operator === operator}
              headRef={(element) => {
                if (element) {
                  headRefs.current.set(operator, element);
                }
                return () => {
                  headRefs.current.delete(operator);
                };
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
