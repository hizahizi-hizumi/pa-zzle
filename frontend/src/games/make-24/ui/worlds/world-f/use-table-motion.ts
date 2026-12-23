import { type RefObject, useLayoutEffect } from "react";

import { useWorldEventEffect } from "@/games/make-24/ui/worlds/use-world-event-effect";
import type { Make24WorldProps } from "@/games/make-24/ui/worlds/world-contract";
import { SHADED_FILTER } from "@/games/make-24/ui/worlds/world-f/table-colors";
import {
  getFanPose,
  getFitTransform,
  getTabGroupRect,
  placeRects,
  TAB_HEIGHT,
  type TableRect,
  targetRect,
} from "@/games/make-24/ui/worlds/world-f/table-layout";

/** 合わさる音に、2枚が重なる瞬間を合わせる。 */
const MEET_MS = 120;
const SQUARE_MS = 110;
const TURN_MS = 190;

const CARRY_START_MS = 340;
const CARRY_MS = 270;
/** 段が上がる音と仕上げの音に、1枚ずつ開くのを合わせる。 */
const FAN_START_MS = 610;
const FAN_STEP_MS = 100;
const FAN_MS = 230;

/** 動きを減らす設定で、断られた2枚が沈んでいる長さ。 */
const REFUSED_MS = 700;

const TARGET_SCALE = 0.9;

const wholePlace: TableRect = { left: 0, top: 0, width: 48.5, height: 37 };

/** 束の一番上の札が、目標の枠の真ん中に収まる変形。 */
export function getCarryTransform(cardIndex: number): string {
  const place = placeRects[cardIndex]!;
  // 上の札の真ん中は、置き場所の真ん中より、下の札の端の半分だけ低い。
  const written =
    place.top + place.height / 2 + (TAB_HEIGHT / 2) * TARGET_SCALE;
  const x = targetRect.left - place.left;
  const y = targetRect.top + targetRect.height / 2 - written;
  return `translate(${x}cqw, ${y}cqw) scale(${TARGET_SCALE})`;
}

function getSlide(from: TableRect, to: TableRect): string {
  return `translate(${to.left - from.left}cqw, ${to.top - from.top}cqw)`;
}

/** 札の動き。動きが済んだ後の姿は、どれもスタイルのほうに書いてある。 */
export function useTableMotion(
  boardRef: RefObject<HTMLElement | null>,
  { event, clearing, finished, reducedMotion }: Make24WorldProps,
): void {
  const find = (selector: string) =>
    boardRef.current?.querySelector<HTMLElement>(selector) ?? null;
  const placeOf = (index: number) => find(`[data-place="${index}"]`);

  useWorldEventEffect(event, (current) => {
    const running: (Animation | undefined)[] = [];
    const move = (
      element: HTMLElement | null,
      keyframes: Keyframe[],
      options: KeyframeAnimationOptions,
    ) => {
      running.push(
        element?.animate(keyframes, { fill: "backwards", ...options }),
      );
    };

    if (reducedMotion) {
      if (current.type === "divided-by-zero") {
        // 動かさずに、割れなかった2枚だけを少しの間、灯りの外に沈める。
        for (const index of [current.firstIndex, current.secondIndex]) {
          move(
            placeOf(index),
            [{ filter: SHADED_FILTER }, { filter: SHADED_FILTER }],
            { duration: REFUSED_MS },
          );
        }
      }
      return () => {
        for (const animation of running) {
          animation?.cancel();
        }
      };
    }

    if (current.type === "merged") {
      const { firstIndex, secondIndex, first, second } = current;
      const slide = getSlide(placeRects[firstIndex]!, placeRects[secondIndex]!);
      const firstCount = first.numbers.length;
      const count = firstCount + second.numbers.length;
      // どちらの札も、束の端に見える場所まで縮んで、上の札の下に入る。
      const tuck = (start: number, length: number) =>
        getFitTransform(wholePlace, getTabGroupRect(start, length, count));
      const firstTucked = `${slide} ${tuck(0, firstCount)}`;
      const secondTucked = tuck(firstCount, count - firstCount);
      move(
        find('[data-ghost="first"]'),
        [
          {
            transform: "translateY(-1.2cqw)",
            opacity: 1,
            easing: "cubic-bezier(.5,0,.8,.6)",
          },
          {
            transform: `${slide} translate(-1.4cqw,-1.4cqw)`,
            opacity: 1,
            offset: 0.52,
            easing: "ease-out",
          },
          { transform: firstTucked, opacity: 1, offset: 0.9 },
          { transform: firstTucked, opacity: 0 },
        ],
        { duration: MEET_MS + SQUARE_MS },
      );
      move(
        find('[data-ghost="second"]'),
        [
          { transform: "none", opacity: 1 },
          { transform: "none", opacity: 1, offset: 0.52, easing: "ease-out" },
          {
            transform: secondTucked,
            opacity: 1,
            offset: 0.9,
          },
          { transform: secondTucked, opacity: 0 },
        ],
        { duration: MEET_MS + SQUARE_MS },
      );
      const place = placeOf(secondIndex);
      for (const tab of place?.querySelectorAll<HTMLElement>("[data-tab]") ??
        []) {
        move(tab, [{ opacity: 0 }, { opacity: 1 }], {
          duration: 40,
          delay: MEET_MS + SQUARE_MS - 50,
        });
      }
      move(
        place?.querySelector<HTMLElement>("[data-written]") ?? null,
        [
          {
            transform: "perspective(120cqw) rotateX(-90deg)",
            opacity: 1,
            easing: "cubic-bezier(.3,.1,.3,1)",
          },
          { transform: "perspective(120cqw) rotateX(6deg)", offset: 0.8 },
          { transform: "perspective(120cqw) rotateX(0deg)", opacity: 1 },
        ],
        { duration: TURN_MS, delay: MEET_MS + 20 },
      );
    }

    if (current.type === "undone") {
      const from = placeRects[current.firstIndex]!;
      const to = placeRects[current.secondIndex]!;
      move(
        placeOf(current.firstIndex),
        [{ transform: getSlide(from, to) }, { transform: "none" }],
        { duration: 210, easing: "cubic-bezier(.2,.7,.2,1)" },
      );
    }

    if (current.type === "divided-by-zero") {
      const from = placeRects[current.firstIndex]!;
      const to = placeRects[current.secondIndex]!;
      const x = (to.left - from.left) * 0.16;
      const y = (to.top - from.top) * 0.16;
      // 重ねようとした札が、途中で押し戻される。
      move(
        placeOf(current.firstIndex),
        [
          { transform: "none" },
          { transform: `translate(${x}cqw, ${y}cqw)`, offset: 0.35 },
          {
            transform: `translate(${-x * 0.2}cqw, ${-y * 0.2}cqw)`,
            offset: 0.7,
          },
          { transform: "none" },
        ],
        { duration: 280, easing: "ease-out" },
      );
    }

    if (current.type === "refused") {
      for (const index of placeRects.keys()) {
        move(
          placeOf(index),
          [
            { transform: "none" },
            { transform: "rotate(-1.2deg)", offset: 0.3 },
            { transform: "rotate(1deg)", offset: 0.65 },
            { transform: "none" },
          ],
          { duration: 220 },
        );
      }
    }

    return () => {
      for (const animation of running) {
        animation?.cancel();
      }
    };
  });

  const finishedIndex = finished?.cardIndex ?? null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: 演出は、クリアしたときに1回だけ流す
  useLayoutEffect(() => {
    if (!clearing || finishedIndex === null || reducedMotion) {
      return;
    }
    const carried = getCarryTransform(finishedIndex);
    const running = [
      placeOf(finishedIndex)?.animate(
        [
          { transform: "none", easing: "cubic-bezier(.45,0,.2,1)" },
          { transform: carried },
        ],
        { duration: CARRY_MS, delay: CARRY_START_MS, fill: "backwards" },
      ),
    ];
    const place = placeOf(finishedIndex);
    for (const order of [0, 1, 2, 3]) {
      // 束の下の札は、合わさってから見え、1枚ずつ扇へ抜けていく。
      const leaveMs = FAN_START_MS + order * FAN_STEP_MS;
      const totalMs = leaveMs + 60;
      running.push(
        place
          ?.querySelector(`[data-tab="${order}"]`)
          ?.animate(
            [
              { opacity: 0 },
              { opacity: 0, offset: (MEET_MS + SQUARE_MS - 50) / totalMs },
              { opacity: 1, offset: (MEET_MS + SQUARE_MS - 10) / totalMs },
              { opacity: 1, offset: leaveMs / totalMs },
              { opacity: 0 },
            ],
            { duration: totalMs },
          ),
      );
      const { rect } = getFanPose(order);
      const x =
        targetRect.left + targetRect.width / 2 - (rect.left + rect.width / 2);
      const y =
        targetRect.top + targetRect.height / 2 - (rect.top + rect.height / 2);
      running.push(
        find(`[data-fan="${order}"]`)?.animate(
          [
            { transform: `translate(${x}cqw, ${y}cqw) scale(.6)`, opacity: 0 },
            { opacity: 1, offset: 0.12 },
            {},
          ],
          {
            duration: FAN_MS,
            delay: FAN_START_MS + order * FAN_STEP_MS,
            easing: "cubic-bezier(.2,.75,.25,1)",
            fill: "backwards",
          },
        ),
      );
    }
    return () => {
      for (const animation of running) {
        animation?.cancel();
      }
    };
  }, [clearing, finishedIndex]);
}
