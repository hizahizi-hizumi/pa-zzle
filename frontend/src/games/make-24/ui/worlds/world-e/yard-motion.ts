import type { Make24WorldEvent } from "@/games/make-24/ui/worlds/world-contract";
import {
  deckRect,
  getConsist,
  LANE_HEIGHT,
  placeRects,
  stopRect,
  type YardRect,
} from "@/games/make-24/ui/worlds/world-e/yard-layout";

type EventOf<Type extends Make24WorldEvent["type"]> = Extract<
  Make24WorldEvent,
  { type: Type }
>;

/** 連結器がはまる瞬間。合わさる音に合わせる。 */
const CLACK_MS = 120;
const MERGE_MS = 330;
const UNDO_MS = 240;

/** クリアの段取り。0.7〜0.9秒の音の段で信号が進み、1.0秒の仕上げで青になる。 */
const ROLL_START_MS = 350;
const TABLE_START_MS = 570;
const TABLE_ARRIVE_MS = 920;
export const GO_MS = 1_000;
const DEPART_MS = 1_750;
const CLEAR_MS = 2_200;
/** 結果へ移るまでに走り出す長さ。24と式が画面から出ない範囲にする。 */
const DEPART_SHIFT = 5;

type Moving = HTMLElement | null | undefined;

function place(from: YardRect, to: YardRect, shift = 0): string {
  const scale = to.width / from.width;
  const top = to.top + (to.height - from.height * scale) / 2;
  return `translate(${to.left - from.left + shift}cqw, ${top - from.top}cqw) scale(${scale})`;
}

/** 1両分の場所で、2両が半分の大きさでつながったときの、左か右の場所。 */
function getHalf(rect: YardRect, side: "left" | "right"): YardRect {
  const width = rect.width / 2;
  return {
    ...rect,
    left: rect.left + (side === "right" ? width - 0.6 : 0.6),
    width,
  };
}

/** 2つが線路の上でつながり、先頭車の荷台に連なるまで。式の順に、先の数が左になる。 */
export function animateMerge(
  event: EventOf<"merged">,
  to: YardRect,
  parts: Record<"first" | "second" | "lead" | "consist", Moving>,
): (Animation | undefined)[] {
  const first = placeRects[event.firstIndex];
  const second = placeRects[event.secondIndex];
  const consist = getConsist(event.result);
  if (!first || !second || !consist) {
    return [];
  }
  // 新しい式の中で、先の数と後の数が受け持つ範囲。間の記号は、先の数が尽きた直後にある。
  let seen = 0;
  const joint = consist.parts.find((part) => {
    seen += part.kind === "wagon" ? 1 : 0;
    return part.kind === "operator" && seen === event.first.numbers.length;
  })!;
  const start = consist.parts[0]!.left;
  const last = consist.parts.at(-1)!;
  const onDeck = (left: number, right: number): YardRect => ({
    left: to.left + left,
    top: to.top + deckRect.top,
    width: right - left,
    height: deckRect.height,
  });

  const clack = CLACK_MS / MERGE_MS;
  const roll = (
    from: YardRect,
    meet: YardRect,
    recoil: number,
    end: YardRect,
  ): Keyframe[] => [
    { transform: "none", opacity: 1, easing: "cubic-bezier(.5,0,.9,.6)" },
    { transform: place(from, meet), offset: clack, easing: "ease-out" },
    {
      transform: place(from, meet, recoil),
      offset: clack + 0.12,
      easing: "cubic-bezier(.4,0,.2,1)",
    },
    { transform: place(from, end), opacity: 1, offset: 0.88 },
    { transform: place(from, end), opacity: 0 },
  ];
  return [
    parts.first?.animate(
      roll(first, getHalf(to, "left"), 1.2, onDeck(start, joint.left)),
      MERGE_MS,
    ),
    parts.second?.animate(
      roll(
        second,
        getHalf(to, "right"),
        1.2,
        onDeck(joint.left + joint.width, last.left + last.width),
      ),
      MERGE_MS,
    ),
    parts.lead?.animate(
      [
        { opacity: 0, transform: "scale(0.94)", easing: "step-end" },
        { opacity: 1, transform: "scale(0.94)", offset: clack + 0.12 },
        { opacity: 1, transform: "none", offset: 0.8 },
        { opacity: 1, transform: "none" },
      ],
      MERGE_MS,
    ),
    parts.consist?.animate(
      [{ opacity: 0 }, { opacity: 0, offset: 0.78 }, { opacity: 1 }],
      MERGE_MS,
    ),
  ];
}

/** つながっていた2つが、元の場所へ分かれて戻る。 */
export function animateUndo(
  { firstIndex, secondIndex }: EventOf<"undone">,
  first: Moving,
  second: Moving,
): (Animation | undefined)[] {
  const joined = placeRects[secondIndex];
  return (
    [
      [first, placeRects[firstIndex], "left"],
      [second, joined, "right"],
    ] as const
  ).map(([element, home, side]) =>
    home && joined
      ? element?.animate(
          [
            { transform: place(home, getHalf(joined, side)) },
            { transform: "none" },
          ],
          { duration: UNDO_MS, easing: "cubic-bezier(.4,0,.2,1)" },
        )
      : undefined,
  );
}

/** つながった勢いのまま、車止めにそっと当たって止まる。 */
export function animateBump(train: Moving): Animation | undefined {
  return train?.animate(
    [
      { translate: "-2cqw 0", easing: "ease-in" },
      { translate: "0 0", offset: 0.5, easing: "ease-out" },
      { translate: "-0.7cqw 0", offset: 0.75, easing: "ease-in" },
      { translate: "0 0" },
    ],
    620,
  );
}

/** 寄っていくが、連結器がはまらずに戻る。 */
export function animateMissedCoupling(
  { firstIndex, secondIndex }: EventOf<"divided-by-zero">,
  first: Moving,
  second: Moving,
): (Animation | undefined)[] {
  const from = placeRects[firstIndex];
  const to = placeRects[secondIndex];
  if (!from || !to) {
    return [];
  }
  const across = Math.sign(to.left - from.left) * 5;
  const down = Math.sign(to.top - from.top) * 5;
  return [
    first?.animate(
      [
        { translate: "0 0", easing: "ease-in" },
        { translate: `${across}cqw ${down}cqw`, offset: 0.4 },
        { translate: `${-across * 0.2}cqw ${-down * 0.2}cqw`, offset: 0.8 },
        { translate: "0 0" },
      ],
      300,
    ),
    second?.animate(
      [
        { translate: "0 0" },
        { translate: "0 0", offset: 0.4 },
        { translate: `${across * 0.3}cqw ${down * 0.3}cqw`, offset: 0.55 },
        { translate: "0 0" },
      ],
      300,
    ),
  ];
}

export function animateRattle(target: Element): Animation {
  return target.animate(
    [
      { translate: "0" },
      { translate: "1.2cqw 0" },
      { translate: "-0.6cqw 0" },
      { translate: "0" },
    ],
    200,
  );
}

/** 動きを減らす設定での「つながらない」。場所を変えず、少しの間だけ色を失わせる。 */
export function showRefusal(target: Moving, duration: number) {
  return target?.animate(
    [
      { filter: "grayscale(1) brightness(1.3)" },
      { filter: "grayscale(1) brightness(1.3)" },
    ],
    duration,
  );
}

/** 線路の右端へ転がり、台で24番線へ運ばれ、青信号でゆっくり動き出す。 */
export function animateDeparture(
  cardIndex: number,
  train: Moving,
  table: Moving,
): (Animation | undefined)[] {
  const from = placeRects[cardIndex];
  if (!from) {
    return [];
  }
  const across = stopRect.left - from.left;
  const up = stopRect.top - from.top;
  // 初めから右端にいる列車は、転がる分の時間も使ってゆっくり上がる。
  const lift = across === 0 ? ROLL_START_MS + 70 : TABLE_START_MS;
  const ease = "cubic-bezier(.45,0,.3,1)";
  const at = (ms: number) => ms / CLEAR_MS;
  const timing = { duration: CLEAR_MS, fill: "both" } as const;
  return [
    train?.animate(
      [
        { transform: "none" },
        { transform: "none", offset: at(ROLL_START_MS), easing: ease },
        {
          transform: `translate(${across}cqw, 0)`,
          offset: at(lift),
          easing: ease,
        },
        {
          transform: `translate(${across}cqw, ${up}cqw)`,
          offset: at(TABLE_ARRIVE_MS),
        },
        {
          transform: `translate(${across}cqw, ${up}cqw)`,
          offset: at(DEPART_MS),
          easing: "cubic-bezier(.5,0,.9,.7)",
        },
        { transform: `translate(${across + DEPART_SHIFT}cqw, ${up}cqw)` },
      ],
      timing,
    ),
    table?.animate(
      [
        { transform: "none", opacity: 0 },
        { transform: "none", opacity: 0, offset: at(lift - 130) },
        { transform: "none", opacity: 1, offset: at(lift - 50) },
        { transform: "none", opacity: 1, offset: at(lift), easing: ease },
        {
          transform: `translateY(${up}cqw)`,
          opacity: 1,
          offset: at(TABLE_ARRIVE_MS),
        },
        { transform: `translateY(${up}cqw)`, opacity: 0, offset: at(GO_MS) },
        { transform: `translateY(${up}cqw)`, opacity: 0 },
      ],
      timing,
    ),
  ];
}

export const tableHeight = LANE_HEIGHT + 2;
