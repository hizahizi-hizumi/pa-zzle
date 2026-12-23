import type { CSSProperties } from "react";

import type { Make24WorldCard } from "@/games/make-24/ui/worlds/world-contract";

/** 長さはすべて、盤面の幅を100とした cqw。 */
export type YardRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export const YARD_BOARD_HEIGHT = 123.5;
export const LANE_HEIGHT = 34;
export const LANE_PITCH = 36;
export const YARD_LANES_HEIGHT = LANE_PITCH * 3;
export const WAGON_WIDTH = 48.5;
/** 右の車止めの分だけ、行き止まりの列車を手前で止める長さ。 */
const STUCK_BACK_OFF = 3.4;

/** 先頭車が、使った車両を載せて運ぶ低い荷台。先頭車の左上からの位置。 */
export const deckRect: YardRect = {
  left: 2.6,
  top: 20,
  width: 42,
  height: 12,
};

const LEVER_WIDTH = 23;

/** 荷台に連なる車両の寸法。使った数の個数だけで決まる。 */
const consistSizes: Record<
  number,
  { length: number; operator: number; bracket: number; fontSize: number }
> = {
  2: { length: 27, operator: 5.4, bracket: 0, fontSize: 7 },
  3: { length: 37, operator: 4.2, bracket: 1.9, fontSize: 5.8 },
  4: { length: 41.2, operator: 3.1, bracket: 1.6, fontSize: 4.6 },
};

export type ConsistPart = {
  kind: "wagon" | "operator" | "bracket";
  text: string;
  /** 先頭車の左端からの位置。 */
  left: number;
  width: number;
};

export function getConsist(card: Make24WorldCard) {
  const size = consistSizes[card.numbers.length];
  if (!size || !card.expressionText) {
    return null;
  }
  const tokens = card.expressionText.match(/\d+|[^\d]/g) ?? [];
  const kinds = tokens.map((text): ConsistPart["kind"] =>
    /\d/.test(text) ? "wagon" : /[()]/.test(text) ? "bracket" : "operator",
  );
  const count = (kind: ConsistPart["kind"]) =>
    kinds.filter((candidate) => candidate === kind).length;
  const widths = {
    operator: size.operator,
    bracket: size.bracket,
    wagon:
      (size.length -
        count("operator") * size.operator -
        count("bracket") * size.bracket) /
      count("wagon"),
  };
  let left = deckRect.left + (deckRect.width - size.length) / 2;
  const parts = tokens.map((text, index): ConsistPart => {
    const kind = kinds[index]!;
    const part = { kind, text, left, width: widths[kind] };
    left += part.width;
    return part;
  });
  return { fontSize: size.fontSize, parts };
}

/** 数の置き場所。合わせても待ったをしても、使っていない車両は動かない。 */
export const placeRects: readonly YardRect[] = [0, 1, 2, 3].map((index) => ({
  left: (index % 2) * (100 - WAGON_WIDTH),
  top: LANE_PITCH * (Math.floor(index / 2) + 1),
  width: WAGON_WIDTH,
  height: LANE_HEIGHT,
}));

/** 24番線の停止位置。看板と信号の右にあり、列車はここから右へ出ていく。 */
export const stopRect: YardRect = {
  left: 100 - WAGON_WIDTH,
  top: 0,
  width: WAGON_WIDTH,
  height: LANE_HEIGHT,
};

/** 行き止まりの列車の場所。車止めは、この右端に付く。 */
export function getStuckRect(index: number): YardRect {
  const rect = placeRects[index]!;
  return rect.left > 0 ? { ...rect, left: rect.left - STUCK_BACK_OFF } : rect;
}

export const leverRects: readonly YardRect[] = [0, 1, 2, 3].map((index) => ({
  left: (index * (100 - LEVER_WIDTH)) / 3,
  top: 108.95,
  width: LEVER_WIDTH,
  height: 14.55,
}));

export function toYardStyle(rect: YardRect): CSSProperties {
  return {
    left: `${rect.left}cqw`,
    top: `${rect.top}cqw`,
    width: `${rect.width}cqw`,
    height: `${rect.height}cqw`,
  };
}
