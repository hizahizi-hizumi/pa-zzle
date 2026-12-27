import { playPartStyles } from "@/components/play-part-styles";
import {
  numberEmphasisTransitionClassName,
  SELECTED_PAD_NUMBER_SCALE,
} from "@/games/number-snake/ui/board/number-emphasis";
import { cn } from "@/lib/utils";

type NumberSnakePadNumberProps = {
  number: number;
  selected: boolean;
};

/** まだ置いていない数字。親のまん中に描く。 */
export function NumberSnakePadNumber({
  number,
  selected,
}: NumberSnakePadNumberProps) {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-0 flex items-center justify-center"
    >
      <span
        className={cn(
          playPartStyles.touch,
          playPartStyles.own,
          numberEmphasisTransitionClassName,
          "flex size-9 items-center justify-center rounded-full leading-none",
          number < 10 ? "text-[1.25rem]" : "text-[1.15625rem]",
          selected &&
            "outline-1 outline-solid outline-offset-2 outline-play-fixed",
        )}
        style={{ scale: selected ? SELECTED_PAD_NUMBER_SCALE : 1 }}
      >
        {number}
      </span>
    </span>
  );
}
