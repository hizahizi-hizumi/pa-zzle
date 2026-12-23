import type { TapHandlers } from "@/components/touch-tap";
import {
  type Make24Operator,
  make24OperatorSymbols,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import {
  getMake24OperatorRect,
  getMake24RectStyle,
} from "@/games/make-24/ui/board/board-geometry";
import { make24OperatorNames } from "@/games/make-24/ui/board/board-names";
import { getMake24KeyTargetProps } from "@/games/make-24/ui/board/use-make-24-keyboard";
import { cn } from "@/lib/utils";

type Make24OperatorButtonProps = {
  operator: Make24Operator;
  /** 記号の段を下に置く、札の置き場所の数。 */
  cardCount: number;
  selected: boolean;
  /** 先に札を選んでいて、次に記号を押せるか。 */
  ready: boolean;
  interactionDisabled: boolean;
  tapHandlers: TapHandlers;
};

export function Make24OperatorButton({
  operator,
  cardCount,
  selected,
  ready,
  interactionDisabled,
  tapHandlers,
}: Make24OperatorButtonProps) {
  const index = make24Operators.indexOf(operator);
  return (
    <button
      type="button"
      aria-label={make24OperatorNames[operator]}
      aria-pressed={selected}
      disabled={interactionDisabled}
      {...getMake24KeyTargetProps({ kind: "operator", index })}
      {...tapHandlers}
      style={getMake24RectStyle(getMake24OperatorRect(index, cardCount))}
      className={cn(
        "absolute flex touch-manipulation select-none items-center justify-center rounded-[1.6cqw] font-bold font-sans text-[9cqw] leading-none outline-none focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-(--workshop-ink) focus-visible:outline-offset-2",
        !ready &&
          "translate-y-[1cqw] bg-(--workshop-tool-resting) text-(--workshop-tool-resting-ink)",
        ready &&
          !selected &&
          "bg-(--workshop-tool) text-(--workshop-ink) shadow-[0_1cqw_0_var(--workshop-tool-edge)] hover:bg-(--workshop-tool-hover)",
        selected &&
          "translate-y-[1cqw] bg-(--workshop-hot-right) text-white shadow-[inset_0_0.8cqw_0_var(--workshop-hot-bottom)]",
      )}
    >
      {make24OperatorSymbols[operator]}
    </button>
  );
}
