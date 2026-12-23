import type { TapHandlers } from "@/components/touch-tap";
import type { Make24Card } from "@/games/make-24/puzzle/cards";
import { formatMake24CardName } from "@/games/make-24/ui/board/board-names";
import { LIFTED_CARD_CLASS_NAME } from "@/games/make-24/ui/board/lifted-card";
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
      className="group absolute inset-0 touch-manipulation select-none outline-none"
    >
      <span
        className={cn(
          "absolute inset-0 rounded-[1.6cqw] group-focus-visible:outline-3 group-focus-visible:outline-solid group-focus-visible:outline-white group-focus-visible:outline-offset-2",
          selected && LIFTED_CARD_CLASS_NAME,
        )}
      >
        <Make24Ingot card={card} tone={getIngotTone(selected, stuck)} />
      </span>
    </button>
  );
}
