import type { CSSProperties } from "react";

/** 盤面の幅を100とした長さ（cqw）で表す矩形。 */
type SampleRect = { left: number; top: number; width: number; height: number };

const CARD_WIDTH = 48.5;
const CARD_HEIGHT = 36;
const OPERATOR_WIDTH = 23;
const CARDS_TOP = 29.5;

export const SAMPLE_BOARD_HEIGHT = 123.5;

export const sampleTargetRect: SampleRect = {
  left: 0,
  top: 0,
  width: 100,
  height: 26,
};

export const samplePlaceRects: readonly SampleRect[] = [0, 1, 2, 3].map(
  (index) => ({
    left: (index % 2) * (CARD_WIDTH + 3),
    top: CARDS_TOP + Math.floor(index / 2) * (CARD_HEIGHT + 3),
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
  }),
);

export const sampleOperatorRects: readonly SampleRect[] = [0, 1, 2, 3].map(
  (index) => ({
    left: (index * (100 - OPERATOR_WIDTH)) / 3,
    top: 108,
    width: OPERATOR_WIDTH,
    height: 15.5,
  }),
);

export function toSampleStyle(rect: SampleRect): CSSProperties {
  return {
    left: `${rect.left}cqw`,
    top: `${rect.top}cqw`,
    width: `${rect.width}cqw`,
    height: `${rect.height}cqw`,
  };
}

/** `from` の真ん中から `to` の真ん中までの移動。 */
export function getSampleShift(from: SampleRect, to: SampleRect): string {
  const horizontal = to.left + to.width / 2 - (from.left + from.width / 2);
  const vertical = to.top + to.height / 2 - (from.top + from.height / 2);
  return `translate(${horizontal}cqw, ${vertical}cqw)`;
}
