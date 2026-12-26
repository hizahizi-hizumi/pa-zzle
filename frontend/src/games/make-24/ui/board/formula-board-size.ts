import type { CSSProperties } from "react";

import {
  FORMULA_PAPER_WIDTH,
  type FormulaPaperLayout,
  getFormulaPaperHeight,
} from "@/games/make-24/ui/board/formula-layout";

type FormulaBoardSize = {
  layout: FormulaPaperLayout;
  numberKeyHeight: string;
  operatorKeyHeight: string;
  keyRowGap: string;
  paperGap: string;
  /** 用紙の上へはみ出す指のために、用紙の上に空ける高さ。 */
  headroom: string;
};

/** `play` と `tutorial` の `cqh` は、盤面の置き場所の高さ。低い画面では、ボタンを縮めて全部を収める。 */
export const formulaBoardSizes = {
  play: {
    layout: "play",
    numberKeyHeight: "clamp(2.75rem, 27cqh - 3rem, 4.25rem)",
    operatorKeyHeight: "clamp(2.5rem, 18cqh - 1.3rem, 3.5rem)",
    keyRowGap: "var(--spacing-play-groups)",
    paperGap: "1.125rem",
    headroom: "0rem",
  },
  tutorial: {
    layout: "figure",
    numberKeyHeight: "clamp(2.75rem, 16.5cqh + 0.15rem, 4.25rem)",
    operatorKeyHeight: "clamp(2.5rem, 11cqh + 0.75rem, 3.5rem)",
    keyRowGap: "0.5rem",
    paperGap: "0.75rem",
    headroom: "clamp(0rem, 15cqh - 2.3rem, 0.75rem)",
  },
  example: {
    layout: "figure",
    numberKeyHeight: "4.25rem",
    operatorKeyHeight: "3.5rem",
    keyRowGap: "0.5rem",
    paperGap: "0.75rem",
    headroom: "0rem",
  },
} as const satisfies Record<string, FormulaBoardSize>;

export function getFormulaBoardSizeStyle({
  numberKeyHeight,
  operatorKeyHeight,
  keyRowGap,
  paperGap,
}: FormulaBoardSize): CSSProperties {
  return {
    "--formula-number-key-height": numberKeyHeight,
    "--formula-operator-key-height": operatorKeyHeight,
    "--formula-key-row-gap": keyRowGap,
    "--formula-paper-gap": paperGap,
    "--formula-keypad-height": `(${paperGap} + ${numberKeyHeight} + ${keyRowGap} + 2 * ${operatorKeyHeight})`,
  } as CSSProperties;
}

/** 用紙と、同じ幅でその下に置くボタンが、高さ `areaHeight` の置き場所に収まる幅。置き場所はサイズコンテナにする。 */
export function getFormulaBoardWidth(
  { layout, headroom }: FormulaBoardSize,
  areaHeight = "100cqh",
): string {
  const widthPerHeight = FORMULA_PAPER_WIDTH / getFormulaPaperHeight(layout);
  return `min(100cqw, 36rem, max(14rem, (${areaHeight} - ${headroom} - var(--formula-keypad-height)) * ${widthPerHeight}))`;
}
