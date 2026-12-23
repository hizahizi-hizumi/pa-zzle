import { useEffect, useRef } from "react";

import { make24Operators } from "@/games/make-24/puzzle/operator";
import { useFinishWorldClear } from "@/games/make-24/ui/worlds/use-finish-world-clear";
import { useWorldEventEffect } from "@/games/make-24/ui/worlds/use-world-event-effect";
import { WorldCardButton } from "@/games/make-24/ui/worlds/WorldCardButton";
import { WorldOperatorButton } from "@/games/make-24/ui/worlds/WorldOperatorButton";
import {
  WatchDial,
  WatchHand,
} from "@/games/make-24/ui/worlds/world-b/WatchDial";
import { WatchGear } from "@/games/make-24/ui/worlds/world-b/WatchGear";
import { WatchScrew } from "@/games/make-24/ui/worlds/world-b/WatchScrew";
import {
  bluedSteel,
  brass,
  steel,
} from "@/games/make-24/ui/worlds/world-b/watch-colors";
import {
  BOARD_HEIGHT,
  DIAL_CENTER,
  DIAL_TOP,
  getCardStyle,
  getGearOffsetStyle,
  getOperatorStyle,
  getPlaceCenter,
  SEATED_SCALE,
} from "@/games/make-24/ui/worlds/world-b/watch-geometry";
import {
  playBlocked,
  playClear,
  playGather,
  playJam,
  playMerge,
  playUndo,
  showRefused,
} from "@/games/make-24/ui/worlds/world-b/watch-motion";
import type { Make24WorldProps } from "@/games/make-24/ui/worlds/world-contract";
import { cn } from "@/lib/utils";

const places = [0, 1, 2, 3];

/** 式の札を、文字盤の中央の高さへ向ける。 */
function getTagSide(index: number) {
  return index < 2 ? "below" : "above";
}

function getGhostStyle(index: number) {
  const { x, y } = getPlaceCenter(index);
  return { left: `${x}cqw`, top: `${y}cqw` };
}

export function WatchBoard(props: Make24WorldProps) {
  const { cards, selection, event, stuck, clearing, finished, reducedMotion } =
    props;
  const boardRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef(new Map<number, HTMLElement>());
  const firstGhostRef = useRef<HTMLDivElement>(null);
  const secondGhostRef = useRef<HTMLDivElement>(null);
  const refusedRef = useRef<HTMLDivElement>(null);
  const seatedRef = useRef<HTMLDivElement>(null);

  useFinishWorldClear(props);

  useWorldEventEffect(event, (current) => {
    const get = (index: number) => cardRefs.current.get(index) ?? null;
    const play = (): Animation[] => {
      if (reducedMotion) {
        return current.type === "divided-by-zero"
          ? showRefused(refusedRef.current, [
              get(current.firstIndex),
              get(current.secondIndex),
            ])
          : [];
      }
      switch (current.type) {
        case "merged":
          return playMerge({
            firstIndex: current.firstIndex,
            secondIndex: current.secondIndex,
            firstGhost: firstGhostRef.current,
            secondGhost: secondGhostRef.current,
            result: get(current.secondIndex),
          });
        case "undone":
          return playUndo(
            current.firstIndex,
            current.secondIndex,
            get(current.firstIndex),
          );
        case "restarted":
          return playGather(cardRefs.current);
        case "divided-by-zero":
          return playBlocked(
            current.firstIndex,
            current.secondIndex,
            get(current.firstIndex),
            get(current.secondIndex),
          );
        case "refused":
          return playJam([...cardRefs.current.values()]);
      }
    };
    const animations = play();
    return () => {
      for (const animation of animations) {
        animation.cancel();
      }
    };
  });

  const finishedIndex = finished?.cardIndex ?? null;
  useEffect(() => {
    if (!clearing || reducedMotion || finishedIndex === null) {
      return;
    }
    const animations = playClear(
      boardRef.current,
      seatedRef.current,
      finishedIndex,
    );
    return () => {
      for (const animation of animations) {
        animation.cancel();
      }
    };
  }, [clearing, reducedMotion, finishedIndex]);

  return (
    <div
      className="[container-type:inline-size]"
      style={{ width: `min(100cqw, 100cqh * ${100 / BOARD_HEIGHT}, 40rem)` }}
    >
      <div
        ref={boardRef}
        className="relative"
        style={{ height: `${BOARD_HEIGHT}cqw` }}
      >
        <div
          className="absolute inset-x-0 h-[100cqw]"
          style={{ top: `${DIAL_TOP}cqw` }}
        >
          <WatchDial finished={clearing} />

          {!clearing &&
            places.map((index) => {
              const card = cards[index];
              const selected = selection?.cardIndex === index && !stuck;
              return (
                card && (
                  <WorldCardButton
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
                      "absolute",
                      selected ? "z-20" : card.expressionText ? "z-15" : "z-10",
                    )}
                    style={getCardStyle(index)}
                  >
                    <span
                      className="absolute"
                      style={getGearOffsetStyle(index)}
                    >
                      <WatchGear
                        card={card}
                        wheel={stuck ? steel : brass}
                        plate={stuck ? steel : selected ? bluedSteel : brass}
                        lifted={selected}
                        wideTag={stuck}
                        tagSide={getTagSide(index)}
                      />
                    </span>
                  </WorldCardButton>
                )
              );
            })}

          {event?.type === "merged" && !reducedMotion && (
            <div key={event.id} aria-hidden="true" className="contents">
              <div
                ref={firstGhostRef}
                className="pointer-events-none absolute z-30 opacity-0"
                style={getGhostStyle(event.firstIndex)}
              >
                <WatchGear
                  card={event.first}
                  wheel={brass}
                  plate={bluedSteel}
                  tagSide={getTagSide(event.firstIndex)}
                />
              </div>
              <div
                ref={secondGhostRef}
                className="pointer-events-none absolute z-31 opacity-0"
                style={getGhostStyle(event.secondIndex)}
              >
                <WatchGear
                  card={event.second}
                  wheel={brass}
                  plate={brass}
                  nextValue={event.result.value}
                  tagSide={getTagSide(event.secondIndex)}
                />
              </div>
            </div>
          )}

          {event?.type === "divided-by-zero" && reducedMotion && (
            <div
              key={event.id}
              ref={refusedRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-30 opacity-0"
            >
              {[event.firstIndex, event.secondIndex].map((index) => {
                const card = cards[index];
                return (
                  card && (
                    <div
                      key={index}
                      className="absolute"
                      style={getGhostStyle(index)}
                    >
                      <WatchGear
                        card={card}
                        wheel={brass}
                        plate={brass}
                        tagSide={getTagSide(index)}
                        drawn
                      />
                    </div>
                  )
                );
              })}
            </div>
          )}

          {clearing && finished && (
            <div
              ref={seatedRef}
              className="pointer-events-none absolute z-20"
              style={{
                left: `${DIAL_CENTER}cqw`,
                top: `${DIAL_CENTER}cqw`,
                transform: `scale(${SEATED_SCALE})`,
              }}
            >
              <WatchGear
                card={finished.card}
                wheel={brass}
                plate={brass}
                wideTag
              >
                <WatchHand />
              </WatchGear>
            </div>
          )}
        </div>

        {make24Operators.map((operator, index) => (
          <WorldOperatorButton
            key={operator}
            operator={operator}
            className="absolute flex items-center justify-center"
            style={getOperatorStyle(index)}
          >
            <WatchScrew
              operator={operator}
              state={
                selection === null || stuck || clearing
                  ? "drawn"
                  : selection.operator === operator
                    ? "chosen"
                    : "ready"
              }
            />
          </WorldOperatorButton>
        ))}
      </div>
    </div>
  );
}
