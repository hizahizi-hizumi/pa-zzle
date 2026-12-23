import type { TapHandlers } from "@/components/touch-tap";
import {
  type Make24Operator,
  make24OperatorSymbols,
} from "@/games/make-24/puzzle/operator";
import { make24OperatorNames } from "@/games/make-24/ui/board/board-names";
import { cn } from "@/lib/utils";

type Make24OperatorButtonProps = {
  operator: Make24Operator;
  selected: boolean;
  disabled: boolean;
  tapHandlers: TapHandlers;
};

export function Make24OperatorButton({
  operator,
  selected,
  disabled,
  tapHandlers,
}: Make24OperatorButtonProps) {
  return (
    <button
      type="button"
      aria-label={make24OperatorNames[operator]}
      aria-pressed={selected}
      disabled={disabled}
      {...tapHandlers}
      className={cn(
        "flex h-14 touch-manipulation select-none items-center justify-center rounded-lg font-bold text-3xl leading-none outline-none focus-visible:outline-2 focus-visible:outline-(--workshop-tool-ink) focus-visible:outline-offset-2 disabled:opacity-45",
        selected
          ? "bg-(--workshop-heat) text-(--workshop-iron-ink)"
          : "bg-(--workshop-tool) text-(--workshop-tool-ink) enabled:hover:bg-(--workshop-tool-hover)",
      )}
    >
      {make24OperatorSymbols[operator]}
    </button>
  );
}
