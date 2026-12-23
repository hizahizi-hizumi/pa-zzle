import {
  type CSSProperties,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  make24OperatorSymbols,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import { useFinishWorldClear } from "@/games/make-24/ui/worlds/use-finish-world-clear";
import { useWorldEventEffect } from "@/games/make-24/ui/worlds/use-world-event-effect";
import { WorldCardButton } from "@/games/make-24/ui/worlds/WorldCardButton";
import { WorldOperatorButton } from "@/games/make-24/ui/worlds/WorldOperatorButton";
import type {
  Make24WorldCard,
  Make24WorldProps,
} from "@/games/make-24/ui/worlds/world-contract";
import { Ball } from "@/games/make-24/ui/worlds/world-d/Ball";
import {
  StrawRing,
  TubeBack,
  TubeFront,
} from "@/games/make-24/ui/worlds/world-d/Furniture";
import {
  drawStarPacking,
  PACK_TIMES,
  type PackedBall,
} from "@/games/make-24/ui/worlds/world-d/pack-stars";
import {
  BOARD_HEIGHT,
  clearTimes,
  getBallCenter,
  getBallRadius,
  markRect,
  operatorRects,
  palette,
  placeRects,
  TUBE_MARK,
  toStyle,
  tubeRect,
} from "@/games/make-24/ui/worlds/world-d/scene";
import { useLookUp } from "@/games/make-24/ui/worlds/world-d/use-look-up";
import { cn } from "@/lib/utils";

const UNDO_MS = 200;
/** 断られた姿を見せておく長さ。 */
const REFUSAL_MS = 800;
const BUMP_MS = 110;
const TAG_SHAPE = "polygon(9% 0, 100% 0, 100% 100%, 9% 100%, 0 78%, 0 22%)";

function toPackedBall(card: Make24WorldCard, index: number): PackedBall {
  const radius = getBallRadius(card);
  return {
    radius,
    center: getBallCenter(index, radius),
    count: card.numbers.length,
  };
}

function toCenterStyle({ center }: PackedBall): CSSProperties {
  return { left: `${center.x}cqw`, top: `${center.y}cqw` };
}

function toShift(from: PackedBall, to: { x: number; y: number }): string {
  return `translate(${to.x - from.center.x}cqw, ${to.y - from.center.y}cqw)`;
}

export function FireworkBoard(props: Make24WorldProps) {
  const { cards, selection, event, stuck, clearing, finished, reducedMotion } =
    props;
  const cardRefs = useRef(new Map<number, HTMLButtonElement>());
  const firstGhostRef = useRef<HTMLDivElement>(null);
  const secondGhostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const viewRef = useRef<HTMLDivElement>(null);

  useFinishWorldClear(props, clearTimes.end);
  useLookUp(viewRef, clearing, reducedMotion);

  // 直前に断られたことの番号。次のことが起きれば、番号が合わなくなって消える。
  const [refusalId, setRefusalId] = useState<number | null>(null);
  const refusal = event !== null && event.id === refusalId ? event : null;

  useWorldEventEffect(event, (current) => {
    const refused =
      current.type === "refused" || current.type === "divided-by-zero";
    if (refused) {
      setRefusalId(current.id);
    }
    const refusalTimer = refused
      ? window.setTimeout(() => setRefusalId(null), REFUSAL_MS)
      : undefined;
    if (reducedMotion) {
      return () => window.clearTimeout(refusalTimer);
    }
    const animations: (Animation | undefined)[] = [];
    let frame = 0;
    if (current.type === "merged") {
      const first = toPackedBall(current.first, current.firstIndex);
      const second = toPackedBall(current.second, current.secondIndex);
      const result = toPackedBall(current.result, current.secondIndex);
      const dx = first.center.x - second.center.x;
      const dy = first.center.y - second.center.y;
      const distance = Math.hypot(dx, dy);
      const reach = (first.radius + second.radius) * 0.72;
      const met = {
        x: second.center.x + (dx / distance) * reach,
        y: second.center.y + (dy / distance) * reach,
      };
      animations.push(
        firstGhostRef.current?.animate(
          [
            { transform: "none", opacity: 1 },
            { transform: toShift(first, met), opacity: 1 },
          ],
          {
            duration: PACK_TIMES.meet,
            fill: "forwards",
            easing: "cubic-bezier(0.4, 0, 0.9, 0.6)",
          },
        ),
        secondGhostRef.current?.animate([{ opacity: 1 }, { opacity: 1 }], {
          duration: PACK_TIMES.meet,
          fill: "forwards",
        }),
        cardRefs.current
          .get(current.secondIndex)
          ?.animate([{ opacity: 0 }, { opacity: 0 }], {
            duration: PACK_TIMES.close,
          }),
        cardRefs.current
          .get(current.secondIndex)
          ?.animate([{ scale: "1.05" }, { scale: "1" }], {
            delay: PACK_TIMES.close,
            duration: PACK_TIMES.end - PACK_TIMES.close,
            easing: "ease-out",
          }),
      );
      const canvas = canvasRef.current;
      const context = canvas?.getContext("2d");
      if (canvas && context) {
        const ratio = Math.min(2, window.devicePixelRatio);
        canvas.width = canvas.clientWidth * ratio;
        canvas.height = canvas.clientHeight * ratio;
        const scale = canvas.width / 100;
        // 玉の動きと同じコマから数え始める。
        let startedAt: number | null = null;
        const draw = (now: number) => {
          startedAt ??= now;
          const time = now - startedAt;
          context.setTransform(1, 0, 0, 1, 0, 0);
          context.clearRect(0, 0, canvas.width, canvas.height);
          if (time >= PACK_TIMES.meet) {
            // 割れた絵を出すコマで、割れる前の玉を消す。
            animations[0]?.cancel();
            animations[1]?.cancel();
          }
          if (time > PACK_TIMES.end) {
            return;
          }
          context.scale(scale, scale);
          drawStarPacking(
            context,
            { first: { ...first, center: met }, second, result },
            time,
          );
          frame = requestAnimationFrame(draw);
        };
        frame = requestAnimationFrame(draw);
      }
    }
    if (current.type === "undone") {
      const first = toPackedBall(current.first, current.firstIndex);
      const second = toPackedBall(current.second, current.secondIndex);
      animations.push(
        cardRefs.current
          .get(current.firstIndex)
          ?.animate(
            [
              { transform: toShift(first, second.center) },
              { transform: "none" },
            ],
            { duration: UNDO_MS, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" },
          ),
      );
    }
    if (current.type === "refused") {
      for (const card of cardRefs.current.values()) {
        animations.push(
          card.animate(
            [
              { rotate: "0deg" },
              { rotate: "-5deg" },
              { rotate: "4deg" },
              { rotate: "0deg" },
            ],
            { duration: 260, easing: "ease-out" },
          ),
        );
      }
    }
    if (current.type === "divided-by-zero") {
      // 先の玉がぶつかるが、縄で縛られていて割れず、はね返る。
      const first = cards[current.firstIndex];
      const second = cards[current.secondIndex];
      if (first && second) {
        const from = toPackedBall(first, current.firstIndex);
        const to = toPackedBall(second, current.secondIndex);
        const dx = to.center.x - from.center.x;
        const dy = to.center.y - from.center.y;
        const distance = Math.hypot(dx, dy);
        const move = (length: number) => ({
          translate: `${(dx / distance) * length}cqw ${(dy / distance) * length}cqw`,
        });
        animations.push(
          cardRefs.current.get(current.firstIndex)?.animate(
            [
              { ...move(0), easing: "ease-in" },
              {
                ...move(distance - from.radius - to.radius),
                offset: 0.24,
                easing: "ease-out",
              },
              { ...move(-4), offset: 0.62, easing: "ease-in-out" },
              move(0),
            ],
            { duration: BUMP_MS / 0.24 },
          ),
          cardRefs.current
            .get(current.secondIndex)
            ?.animate(
              [
                { ...move(0), easing: "ease-out" },
                { ...move(4), offset: 0.3, easing: "ease-in-out" },
                { ...move(-1.5), offset: 0.7, easing: "ease-in-out" },
                move(0),
              ],
              { delay: BUMP_MS, duration: 300 },
            ),
        );
      }
    }
    return () => {
      window.clearTimeout(refusalTimer);
      cancelAnimationFrame(frame);
      const canvas = canvasRef.current;
      canvas?.getContext("2d")?.reset();
      for (const animation of animations) {
        animation?.cancel();
      }
    };
  });

  const merged = event?.type === "merged" && !reducedMotion ? event : null;
  const finishedBall =
    finished && toPackedBall(finished.card, finished.cardIndex);
  const travelRef = useRef<HTMLDivElement>(null);
  const tubeRef = useRef<HTMLDivElement>(null);

  const startClearMotion = useEffectEvent(() => {
    if (!finishedBall) {
      return [];
    }
    const mouthX = tubeRect.left + tubeRect.width / 2;
    const over = toShift(finishedBall, { x: mouthX, y: -14 });
    const inside = toShift(finishedBall, { x: mouthX, y: 17.5 });
    return [
      travelRef.current?.animate(
        [
          { transform: "none", opacity: 0, zIndex: 20 },
          { transform: "none", opacity: 0, offset: 0.48, zIndex: 20 },
          {
            transform: "none",
            opacity: 1,
            offset: 0.485,
            zIndex: 20,
            easing: "cubic-bezier(0.3, 0, 0.3, 1)",
          },
          {
            transform: `${over} scale(0.38)`,
            opacity: 1,
            offset: 0.82,
            zIndex: 0,
            easing: "cubic-bezier(0.6, 0, 1, 0.8)",
          },
          { transform: `${inside} scale(0.3)`, opacity: 1, zIndex: 0 },
        ],
        { duration: clearTimes.inTube },
      ),
      // 打ち上げの反動。
      tubeRef.current?.animate(
        [
          { transform: "none" },
          { transform: "translateY(1.6cqw)" },
          { transform: "none" },
        ],
        { delay: clearTimes.launch, duration: 180 },
      ),
    ];
  });
  // 描き直しで流れ直さないよう、クリアの始まりだけで流す。
  useLayoutEffect(() => {
    if (!clearing || reducedMotion) {
      return;
    }
    const animations = startClearMotion();
    return () => {
      for (const animation of animations) {
        animation?.cancel();
      }
    };
  }, [clearing, reducedMotion]);

  const fading = cn(
    "transition-opacity duration-300",
    clearing && "opacity-0",
    reducedMotion && "transition-none",
  );

  return (
    <div
      className="relative [container-type:inline-size]"
      style={{ width: `min(100cqw, 100cqh * ${100 / BOARD_HEIGHT}, 40rem)` }}
    >
      <div
        className="absolute"
        style={toStyle(markRect)}
        {...{ [TUBE_MARK]: "" }}
      />
      <div
        ref={viewRef}
        className="relative"
        style={{
          height: `${BOARD_HEIGHT}cqw`,
        }}
      >
        <div role="img" aria-label={finished ? "24ができた" : "目標の24"}>
          <TubeBack />
        </div>

        <div className={fading}>
          {placeRects.map((rect, index) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: 置き場所の番号がそのまま場所を表す
              key={index}
              className="absolute"
              style={toStyle(rect)}
            >
              <StrawRing
                selected={!clearing && selection?.cardIndex === index}
                called={refusal?.type === "refused" && cards[index] !== null}
              />
            </div>
          ))}
        </div>

        {clearing && finished && finishedBall && !reducedMotion && (
          <div
            aria-hidden="true"
            ref={travelRef}
            className="absolute opacity-0"
            style={toCenterStyle(finishedBall)}
          >
            <Ball card={finished.card} pattern={finished.cardIndex} />
          </div>
        )}

        <div
          aria-hidden="true"
          ref={tubeRef}
          className={cn("pointer-events-none relative", clearing && "z-1")}
        >
          <TubeFront />
          <span
            className="absolute flex items-center justify-center font-extrabold leading-none"
            style={{
              ...toStyle({ left: 40.75, top: 5, width: 18.5, height: 14 }),
              color: palette.ink,
              fontSize: "12.2cqw",
            }}
          >
            24
          </span>
        </div>

        {placeRects.map((rect, index) => {
          const card = cards[index];
          if (!card || clearing) {
            return null;
          }
          const radius = getBallRadius(card);
          const selected = selection?.cardIndex === index;
          return (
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
              className="absolute rounded-[4cqw]"
              style={{ ...toStyle(rect), color: palette.label }}
            >
              <span
                className="absolute transition-transform duration-100 motion-reduce:transition-none"
                style={{
                  left: "50%",
                  top: `${getBallCenter(index, radius).y - rect.top}cqw`,
                  transform: selected ? "translateY(-2.2cqw)" : "none",
                }}
              >
                <Ball
                  card={card}
                  pattern={index}
                  selected={selected && !stuck}
                  damp={stuck}
                  bound={
                    refusal?.type === "divided-by-zero" &&
                    (refusal.firstIndex === index ||
                      refusal.secondIndex === index)
                  }
                />
              </span>
            </WorldCardButton>
          );
        })}

        {merged && (
          <div key={merged.id} aria-hidden="true">
            <div
              ref={secondGhostRef}
              className="absolute opacity-0"
              style={toCenterStyle(
                toPackedBall(merged.second, merged.secondIndex),
              )}
            >
              <Ball card={merged.second} pattern={merged.secondIndex} />
            </div>
            <div
              ref={firstGhostRef}
              className="absolute opacity-0"
              style={toCenterStyle(
                toPackedBall(merged.first, merged.firstIndex),
              )}
            >
              <Ball card={merged.first} pattern={merged.firstIndex} selected />
            </div>
          </div>
        )}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full"
        />

        <div className={fading}>
          {/* 記号の札を通した導火線。 */}
          <div
            className="absolute"
            style={{
              left: "-3cqw",
              right: "-3cqw",
              top: "115cqw",
              height: "1.5cqw",
              backgroundColor: palette.straw,
              backgroundImage: `repeating-linear-gradient(115deg, ${palette.strawDark} 0 0.5cqw, transparent 0.5cqw 1.8cqw)`,
            }}
          />
          {make24Operators.map((operator, index) => {
            const chosen = selection?.operator === operator;
            const usable = selection !== null && !stuck;
            return (
              <WorldOperatorButton
                key={operator}
                operator={operator}
                className="absolute transition-transform duration-100 motion-reduce:transition-none"
                style={{
                  ...toStyle(operatorRects[index]!),
                  color: palette.label,
                  transform: chosen ? "translateY(-1.4cqw)" : "none",
                }}
              >
                <span
                  className="absolute inset-0 translate-x-[0.7cqw] translate-y-[0.9cqw]"
                  style={{
                    clipPath: TAG_SHAPE,
                    backgroundColor: palette.benchDark,
                  }}
                />
                <span
                  className="absolute inset-0 flex items-center justify-center font-extrabold leading-none"
                  style={{
                    clipPath: TAG_SHAPE,
                    fontSize: "12cqw",
                    backgroundColor: chosen
                      ? palette.red
                      : usable
                        ? palette.label
                        : "#6b5140",
                    color: chosen
                      ? palette.label
                      : usable
                        ? palette.ink
                        : "#a58a70",
                  }}
                >
                  <span
                    className="absolute rounded-full"
                    style={{
                      left: "1.4cqw",
                      width: "2.4cqw",
                      height: "2.4cqw",
                      backgroundColor: palette.straw,
                    }}
                  />
                  <span className="translate-x-[0.6cqw] -translate-y-[0.7cqw]">
                    {make24OperatorSymbols[operator]}
                  </span>
                </span>
              </WorldOperatorButton>
            );
          })}
        </div>
      </div>
    </div>
  );
}
