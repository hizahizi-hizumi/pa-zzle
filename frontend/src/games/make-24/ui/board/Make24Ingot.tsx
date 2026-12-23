import type { Make24Card } from "@/games/make-24/puzzle/cards";
import {
  MAKE_24_INGOT_HEIGHT,
  MAKE_24_INGOT_WIDTH,
} from "@/games/make-24/ui/board/board-geometry";
import { ExpressionLine } from "@/games/make-24/ui/board/ExpressionLine";
import { Make24NumberFace } from "@/games/make-24/ui/board/Make24Ingot/Make24NumberFace";
import { MetalBarShape } from "@/games/make-24/ui/board/MetalBarShape";
import { MetalBarSheen } from "@/games/make-24/ui/board/MetalBarSheen";

export type Make24IngotTone = "silver" | "cold" | "hot";

type Make24IngotProps = {
  card: Make24Card;
  tone: Make24IngotTone;
};

const ingotSize = {
  width: MAKE_24_INGOT_WIDTH,
  height: MAKE_24_INGOT_HEIGHT,
} as const;

const EXPRESSION_FONT_SIZE = 4.8;
const EXPRESSION_WIDTH = 35.5;

/** 数を刻んだ地金。`data-ingot-*` の要素は、溶け合う動き・知らせの動き・完成演出が掴む。 */
export function Make24Ingot({ card, tone }: Make24IngotProps) {
  return (
    <span
      aria-hidden="true"
      data-ingot-body
      className="absolute inset-0 rounded-[1.6cqw] shadow-[0_0.9cqw_1.4cqw_rgb(0_0_0/0.45)]"
    >
      <MetalBarShape size={ingotSize} tone={tone} />
      <span data-ingot-heat className="absolute inset-0 opacity-0">
        <MetalBarShape size={ingotSize} tone="hot" />
      </span>
      <span data-ingot-molten className="absolute inset-0 opacity-0">
        <MetalBarShape size={ingotSize} tone="molten" />
      </span>
      <MetalBarSheen size={ingotSize} />
      <span
        data-ingot-number
        className="absolute inset-0 flex flex-col items-center justify-center gap-[0.7cqw] font-sans text-(--workshop-ink) [text-shadow:0_0.3cqw_0_var(--workshop-ink-edge)]"
      >
        <Make24NumberFace value={card.value} />
        {card.expression.kind === "operation" && (
          <ExpressionLine
            expression={card.expression}
            fontSize={EXPRESSION_FONT_SIZE}
            width={EXPRESSION_WIDTH}
          />
        )}
      </span>
    </span>
  );
}
