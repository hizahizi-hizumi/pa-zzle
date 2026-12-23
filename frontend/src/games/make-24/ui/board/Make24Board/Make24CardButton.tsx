import type { TapHandlers } from "@/components/touch-tap";
import type { Make24Card } from "@/games/make-24/puzzle/cards";
import { formatMake24Expression } from "@/games/make-24/puzzle/expression";
import { formatMake24CardName } from "@/games/make-24/ui/board/board-names";
import { Make24NumberFace } from "@/games/make-24/ui/board/Make24Board/Make24CardButton/Make24NumberFace";
import { cn } from "@/lib/utils";

type Make24CardButtonProps = {
  card: Make24Card;
  selected: boolean;
  finished: boolean;
  interactionDisabled: boolean;
  tapHandlers: TapHandlers;
};

/** 記号と括弧を含めた1字の幅の平均（em）。式を札の幅の1行に収めるのに使う。 */
const EXPRESSION_CHARACTER_WIDTH_EM = 0.66;

export function Make24CardButton({
  card,
  selected,
  finished,
  interactionDisabled,
  tapHandlers,
}: Make24CardButtonProps) {
  const expression =
    card.expression.kind === "operation"
      ? formatMake24Expression(card.expression)
      : null;

  return (
    <button
      type="button"
      aria-label={formatMake24CardName(card)}
      aria-pressed={selected}
      disabled={interactionDisabled}
      data-make-24-card={finished ? "finished" : "iron"}
      {...tapHandlers}
      className={cn(
        "relative flex size-full touch-manipulation select-none items-center justify-center rounded-lg outline-none [container-type:size] focus-visible:outline-2 focus-visible:outline-(--workshop-tool-ink) focus-visible:outline-offset-2",
        finished
          ? "bg-(--workshop-gold) text-(--workshop-gold-ink)"
          : "bg-(--workshop-iron) text-(--workshop-iron-ink) enabled:hover:bg-(--workshop-iron-hover)",
        selected && "ring-4 ring-(--workshop-heat)",
      )}
    >
      <Make24NumberFace value={card.value} />
      {expression !== null && (
        <span
          className={cn(
            "absolute inset-x-0 bottom-[8cqh] whitespace-nowrap text-center font-medium leading-none",
            !finished && "text-(--workshop-iron-expression)",
          )}
          style={{
            fontSize: `min(11cqh, 92cqw / ${expression.length * EXPRESSION_CHARACTER_WIDTH_EM})`,
          }}
        >
          {expression}
        </span>
      )}
    </button>
  );
}
