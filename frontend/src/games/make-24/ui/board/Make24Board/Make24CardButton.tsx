import type { TapHandlers } from "@/components/touch-tap";
import type { Make24Card } from "@/games/make-24/puzzle/cards";
import { formatMake24CardName } from "@/games/make-24/ui/board/board-names";
import {
  Make24Ingot,
  type Make24IngotTone,
} from "@/games/make-24/ui/board/Make24Ingot";
import { getMake24KeyTargetProps } from "@/games/make-24/ui/board/use-make-24-keyboard";
import { cn } from "@/lib/utils";

type Make24CardButtonProps = {
  cardIndex: number;
  card: Make24Card;
  selected: boolean;
  stuck: boolean;
  interactionDisabled: boolean;
  tapHandlers: TapHandlers;
};

function getIngotTone(selected: boolean, stuck: boolean): Make24IngotTone {
  if (selected) {
    return "hot";
  }
  return stuck ? "cold" : "silver";
}

export function Make24CardButton({
  cardIndex,
  card,
  selected,
  stuck,
  interactionDisabled,
  tapHandlers,
}: Make24CardButtonProps) {
  return (
    <button
      type="button"
      aria-label={formatMake24CardName(card)}
      aria-pressed={selected}
      disabled={interactionDisabled}
      {...getMake24KeyTargetProps({ kind: "card", index: cardIndex })}
      {...tapHandlers}
      className="absolute inset-0 touch-manipulation select-none rounded-[1.6cqw] outline-none focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-white focus-visible:outline-offset-2"
    >
      <span
        className={cn(
          "absolute inset-0",
          selected && "-translate-y-[1.6cqw] scale-[1.03]",
        )}
      >
        <Make24Ingot card={card} tone={getIngotTone(selected, stuck)} />
      </span>
    </button>
  );
}
