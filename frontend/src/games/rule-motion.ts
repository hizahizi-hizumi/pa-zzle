import { prefersReducedMotion } from "@/lib/motion";

/**
 * 動きの決まりの試作。盤の物が替わるときは、背景と同じ傾きの境目が1回だけ通り、
 * 通った所から新しい姿になる。薄くせず、大きさも変えない。
 */
/** 「移る」の緩急。すぐ動き出し、ゆっくり止まる。 */
export const RULE_EASING = "cubic-bezier(0.2, 0, 0, 1)";
/** 「替わる」の緩急。境目が進むのが目で追えるよう、ほぼ同じ速さで進める。 */
export const RULE_WIPE_EASING = "cubic-bezier(0.4, 0.2, 0.6, 0.95)";
/** 1つの物が替わる・移るのにかける時間。物の大きさによらず同じにする。 */
export const RULE_STEP_MS = 220;
/** 完成で、盤の端から端まで境目が通る時間。 */
export const RULE_CLEAR_MS = 700;
/** 最後の1手の動きが終わるまで、完成の動きを待たせる。 */
export const RULE_CLEAR_LEAD_MS = RULE_STEP_MS + 80;
export const RULE_CLEAR_END_MS = RULE_CLEAR_LEAD_MS + RULE_CLEAR_MS;
export const RULE_CLEAR_HOLD_MS = 600;

/** 境目の傾き。「＼」の向きに、縦3につき横1。背景の斜めの境目と同じ。 */
export const WIPE_SLANT = 1 / 3;

/** 境目が進む向き。引いた線は引いた向き、ほかは右。 */
export type WipeDirection = "right" | "left" | "down" | "up";

export type WipeBox = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/** 境目が通り終えて消えた姿。消す前の姿を描いておく要素に付け、`playWipe` の `disappear` の間だけ見せる。 */
export const WIPED_OUT_STYLE = {
  clipPath: "polygon(0px 0px, 0px 0px, 0px 0px)",
} as const;

type WipeOptions = {
  direction?: WipeDirection;
  durationMs?: number;
  delayMs?: number;
  /** 境目が通った所から消す。 */
  disappear?: boolean;
  easing?: string;
  /** 消した姿を、動きが終わった後も保つときは `both` にする。 */
  fill?: FillMode;
  /** `clip-path` の座標の大きさ。HTML の要素は省くと自分の大きさ、SVG の図形は図の座標での大きさを渡す。 */
  box?: WipeBox;
  /** SVG の図形で、`box` を `viewBox` の座標で渡すときに付ける。付けないと、座標の原点は図形を囲む箱の左上になる。 */
  referenceBox?: "view-box";
};

/** 境目が `progress`（0〜1）まで進んだときに見せる範囲。 */
function getWipeShape(
  direction: WipeDirection,
  progress: number,
  disappear: boolean,
  { left, top, width, height }: WipeBox,
): string {
  const points = (() => {
    if (direction === "right" || direction === "left") {
      const slant = height * WIPE_SLANT;
      const reach =
        (width + slant) * (direction === "right" ? progress : 1 - progress);
      const topX = left - slant + reach;
      const bottomX = topX + slant;
      const keepsLeft = (direction === "right") !== disappear;
      const edge = keepsLeft ? left - slant * 2 : left + width + slant * 2;
      return [
        [edge, top],
        [topX, top],
        [bottomX, top + height],
        [edge, top + height],
      ];
    }
    const slant = width / WIPE_SLANT;
    const reach =
      (height + slant) * (direction === "down" ? progress : 1 - progress);
    const leftY = top - slant + reach;
    const rightY = leftY + slant;
    const keepsTop = (direction === "down") !== disappear;
    const edge = keepsTop ? top - slant * 2 : top + height + slant * 2;
    return [
      [left, edge],
      [left, leftY],
      [left + width, rightY],
      [left + width, edge],
    ];
  })();
  return `polygon(${points.map(([x, y]) => `${x}px ${y}px`).join(", ")})`;
}

/** 物を、境目が1回通る動きで出す・消す。動かせない環境と動きを減らす設定では何もせず null を返す。 */
export function playWipe(
  element: Element | null | undefined,
  {
    direction = "right",
    durationMs = RULE_STEP_MS,
    delayMs = 0,
    disappear = false,
    easing = RULE_WIPE_EASING,
    fill = "backwards",
    box,
    referenceBox,
  }: WipeOptions = {},
): Animation | null {
  if (typeof element?.animate !== "function" || prefersReducedMotion()) {
    return null;
  }
  const { offsetWidth = 0, offsetHeight = 0 } = element as HTMLElement;
  const area = box ?? {
    left: 0,
    top: 0,
    width: offsetWidth,
    height: offsetHeight,
  };
  const keyframes = [0, 1].map((progress) => {
    const shape = getWipeShape(direction, progress, disappear, area);
    return { clipPath: referenceBox ? `${shape} ${referenceBox}` : shape };
  });
  return element.animate(keyframes, {
    duration: durationMs,
    delay: delayMs,
    easing,
    fill,
  });
}
