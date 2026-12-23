import { useLayoutEffect, useRef, useState } from "react";

import { make24Operators } from "@/games/make-24/puzzle/operator";
import { useFinishWorldClear } from "@/games/make-24/ui/worlds/use-finish-world-clear";
import { useWorldEventEffect } from "@/games/make-24/ui/worlds/use-world-event-effect";
import { WorldCardButton } from "@/games/make-24/ui/worlds/WorldCardButton";
import { WorldOperatorButton } from "@/games/make-24/ui/worlds/WorldOperatorButton";
import { FinishedExpression } from "@/games/make-24/ui/worlds/world-a/FinishedExpression";
import { FoundryScene } from "@/games/make-24/ui/worlds/world-a/FoundryScene";
import {
  BOARD_HEIGHT,
  cardRects,
  getPlaceShift,
  operatorRects,
  toStyle,
} from "@/games/make-24/ui/worlds/world-a/foundry-layout";
import { IronStamp } from "@/games/make-24/ui/worlds/world-a/IronStamp";
import {
  createLumpPainter,
  type LumpPainter,
} from "@/games/make-24/ui/worlds/world-a/lump-painter";
import {
  POUR_MS,
  paintPour,
} from "@/games/make-24/ui/worlds/world-a/pour-painter";
import { StruckFace } from "@/games/make-24/ui/worlds/world-a/StruckFace";
import type { Make24WorldProps } from "@/games/make-24/ui/worlds/world-contract";
import { cn } from "@/lib/utils";

const faceClass =
  "absolute flex flex-col items-center justify-center font-extrabold leading-none [text-shadow:0_0.035em_0_rgb(255_214_190/0.5)]";

/** 動きを減らす設定で、割れなかった2つを冷えた姿で見せておく時間。 */
const REFUSED_MS = 700;

export function FoundryBoard(props: Make24WorldProps) {
  const { cards, selection, event, stuck, clearing, finished, reducedMotion } =
    props;
  const sceneRef = useRef<SVGSVGElement>(null);
  const painterRef = useRef<LumpPainter>(null);
  const cardRefs = useRef(new Map<number, HTMLButtonElement>());
  const ghostRefs = useRef<(HTMLDivElement | null)[]>([]);
  const facesRef = useRef<HTMLDivElement>(null);
  const [refusedPlaces, setRefusedPlaces] = useState<readonly number[]>([]);

  useFinishWorldClear(props);

  useLayoutEffect(() => {
    const painter = createLumpPainter(sceneRef.current!);
    painterRef.current = painter;
    return () => painter.stop();
  }, []);

  // 合わせる動きを先に始めておき、落ち着いた姿で途中を上書きしない。
  useWorldEventEffect(event, (current) => {
    const painter = painterRef.current;
    if (reducedMotion) {
      if (current.type !== "divided-by-zero") {
        return;
      }
      setRefusedPlaces([current.firstIndex, current.secondIndex]);
      const timer = window.setTimeout(() => setRefusedPlaces([]), REFUSED_MS);
      return () => {
        window.clearTimeout(timer);
        setRefusedPlaces([]);
      };
    }
    if (!painter) {
      return;
    }
    const animations: (Animation | undefined)[] = [];
    if (current.type === "merged" || current.type === "undone") {
      painter.play({
        kind: current.type === "merged" ? "merge" : "split",
        first: current.firstIndex,
        second: current.secondIndex,
        firstCount: current.first.numbers.length,
        secondCount: current.second.numbers.length,
      });
    }
    if (current.type === "merged") {
      const [firstGhost, secondGhost] = ghostRefs.current;
      animations.push(
        firstGhost?.animate(
          [
            { transform: "none", opacity: 1 },
            {
              transform: getPlaceShift(current.firstIndex, current.secondIndex),
              opacity: 0,
            },
          ],
          { duration: 190, easing: "cubic-bezier(0.4, 0, 0.6, 1)" },
        ),
        secondGhost?.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 130,
        }),
        // 溶け合った肌に、新しい数を打ち込む。
        cardRefs.current.get(current.secondIndex)?.animate(
          [
            { opacity: 0, scale: "1.3" },
            { opacity: 1, scale: "0.96", offset: 0.6 },
            { opacity: 1, scale: "1" },
          ],
          { duration: 170, delay: 150, fill: "backwards", easing: "ease-in" },
        ),
      );
    }
    if (current.type === "undone") {
      for (const index of [current.firstIndex, current.secondIndex]) {
        animations.push(
          cardRefs.current
            .get(index)
            ?.animate([{ opacity: 0 }, { opacity: 0 }, { opacity: 1 }], 240),
        );
      }
    }
    if (current.type === "divided-by-zero") {
      painter.play({
        kind: "repel",
        first: current.firstIndex,
        second: current.secondIndex,
      });
      const bump = (from: number, to: number) =>
        cardRefs.current.get(from)?.animate(
          [
            { transform: "none" },
            {
              transform: getPlaceShift(from, to).replace(
                /-?[\d.]+cqw/g,
                (length) => `${Number.parseFloat(length) * 0.09}cqw`,
              ),
            },
            { transform: "none" },
          ],
          { duration: 260, easing: "ease-in-out" },
        );
      animations.push(
        bump(current.firstIndex, current.secondIndex),
        bump(current.secondIndex, current.firstIndex),
      );
    }
    if (current.type === "refused") {
      animations.push(
        facesRef.current?.animate(
          [
            { translate: "0" },
            { translate: "-1.2cqw 0" },
            { translate: "1cqw 0" },
            { translate: "0" },
          ],
          { duration: 220 },
        ),
      );
    }
    return () => {
      for (const animation of animations) {
        animation?.cancel();
      }
    };
  });

  const selectedIndex = selection?.cardIndex;
  useLayoutEffect(() => {
    painterRef.current?.rest(
      cards.map((card, index) => ({
        // 24になった塊は熱いまま型へ流れる。動かさない設定では、もう流れた後にする。
        count: clearing && reducedMotion ? 0 : (card?.numbers.length ?? 0),
        heat:
          (card && stuck) || refusedPlaces.includes(index)
            ? -1
            : clearing || selectedIndex === index
              ? 1
              : 0,
      })),
      reducedMotion,
    );
  }, [cards, selectedIndex, stuck, refusedPlaces, clearing, reducedMotion]);

  const finishedIndex = finished?.cardIndex;
  useLayoutEffect(() => {
    const scene = sceneRef.current;
    const painter = painterRef.current;
    if (!clearing || finishedIndex === undefined || !scene || !painter) {
      return;
    }
    if (reducedMotion) {
      paintPour(scene, painter, finishedIndex, POUR_MS);
      return;
    }
    const startedAt = performance.now();
    let frame = 0;
    const tick = () => {
      const time = Math.min(performance.now() - startedAt, POUR_MS);
      paintPour(scene, painter, finishedIndex, time);
      if (time < POUR_MS) {
        frame = requestAnimationFrame(tick);
      }
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [clearing, finishedIndex, reducedMotion]);

  return (
    <div
      className="[container-type:inline-size]"
      style={{ width: `min(100cqw, 100cqh * ${100 / BOARD_HEIGHT}, 40rem)` }}
    >
      <div
        ref={facesRef}
        className="relative"
        style={{ height: `${BOARD_HEIGHT}cqw` }}
      >
        <FoundryScene ref={sceneRef} clearing={clearing} />
        <span role="img" aria-label={finished ? "24ができた" : "目標の24"} />

        {cardRects.map((rect, index) => {
          const card = cards[index];
          return (
            card && (
              <WorldCardButton
                // biome-ignore lint/suspicious/noArrayIndexKey: 置き場所の番号がそのまま塊の場所を表す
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
                  faceClass,
                  "rounded-[12cqw]",
                  stuck || refusedPlaces.includes(index)
                    ? "text-[#e6d8cf] transition-colors delay-200 duration-150 motion-reduce:transition-none"
                    : "text-[#1d0702]",
                )}
                style={toStyle(rect)}
              >
                <span
                  className={cn(
                    "flex flex-col items-center",
                    clearing &&
                      "opacity-0 transition-opacity delay-[340ms] duration-100 motion-reduce:transition-none",
                  )}
                >
                  <StruckFace card={card} />
                </span>
              </WorldCardButton>
            )
          );
        })}

        {event?.type === "merged" &&
          !reducedMotion &&
          [
            { place: event.firstIndex, card: event.first },
            { place: event.secondIndex, card: event.second },
          ].map(({ place, card }, order) => (
            <div
              key={`${event.id}-${place}`}
              ref={(element) => {
                ghostRefs.current[order] = element;
              }}
              aria-hidden="true"
              className={cn(
                faceClass,
                "pointer-events-none text-[#1d0702] opacity-0",
              )}
              style={toStyle(cardRects[place]!)}
            >
              <StruckFace card={card} />
            </div>
          ))}

        {make24Operators.map((operator, index) => (
          <WorldOperatorButton
            key={operator}
            operator={operator}
            className={cn(
              "absolute rounded-[3cqw] transition-opacity duration-300 motion-reduce:transition-none",
              clearing && "opacity-0 delay-700 motion-reduce:delay-0",
            )}
            style={toStyle(operatorRects[index]!)}
          >
            <IronStamp
              operator={operator}
              index={index}
              state={
                selection === null || stuck || clearing
                  ? "resting"
                  : selection.operator === operator
                    ? "hot"
                    : "ready"
              }
            />
          </WorldOperatorButton>
        ))}

        {clearing && finished && (
          <FinishedExpression
            text={finished.card.expressionText ?? ""}
            reducedMotion={reducedMotion}
          />
        )}
      </div>
    </div>
  );
}
