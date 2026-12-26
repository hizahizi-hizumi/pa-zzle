import type { CSSProperties } from "react";

import {
  FORMULA_PANEL_WIDTH,
  formulaPanelGeometry,
} from "@/games/make-24/ui/board/formula-layout";

type FormulaBoardSize = {
  numberKeyHeight: string;
  operatorKeyHeight: string;
  panelGap: string;
  /** 式の面の上へはみ出す指のために、式の面の上に空ける高さ。 */
  headroom: string;
};

/** `play` と `tutorial` の `cqh` は、盤面の置き場所の高さ。低い画面では、ボタンを縮めて全部を収める。 */
export const formulaBoardSizes = {
  play: {
    numberKeyHeight: "clamp(2.75rem, 27cqh - 3rem, 4.25rem)",
    operatorKeyHeight: "clamp(2.5rem, 18cqh - 1.3rem, 3.5rem)",
    // スマートフォンでは、余った高さが式の面の上下に入るので、盤面の置き場所が 0 を渡す。
    panelGap: "var(--formula-play-panel-gap)",
    headroom: "0rem",
  },
  tutorial: {
    numberKeyHeight: "clamp(2.75rem, 16.5cqh + 0.15rem, 4.25rem)",
    operatorKeyHeight: "clamp(2.5rem, 11cqh + 0.75rem, 3.5rem)",
    panelGap: "0.75rem",
    headroom: "clamp(0rem, 15cqh - 1.6rem, 1.5rem)",
  },
  example: {
    numberKeyHeight: "4.25rem",
    operatorKeyHeight: "3.5rem",
    panelGap: "0.75rem",
    headroom: "0rem",
  },
} as const satisfies Record<string, FormulaBoardSize>;

export function getFormulaBoardSizeStyle({
  numberKeyHeight,
  operatorKeyHeight,
  panelGap,
}: FormulaBoardSize): CSSProperties {
  return {
    "--formula-number-key-height": numberKeyHeight,
    "--formula-operator-key-height": operatorKeyHeight,
    "--formula-panel-gap": panelGap,
    "--formula-keypad-height": `(${panelGap} + ${numberKeyHeight} + var(--spacing-play-groups) + 2 * ${operatorKeyHeight})`,
  } as CSSProperties;
}

/** 式の面と、同じ幅でその下に置くボタンが、高さ `areaHeight` の置き場所に収まる幅。置き場所はサイズコンテナにする。 */
export function getFormulaBoardWidth(
  { headroom }: FormulaBoardSize,
  areaHeight = "100cqh",
): string {
  const widthPerHeight = FORMULA_PANEL_WIDTH / formulaPanelGeometry.height;
  return `min(100cqw, 36rem, max(14rem, (${areaHeight} - ${headroom} - var(--formula-keypad-height)) * ${widthPerHeight}))`;
}
