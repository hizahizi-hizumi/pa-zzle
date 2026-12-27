import { playPartStyles } from "@/components/play-part-styles";
import {
  numberEmphasisTransitionClassName,
  S,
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
          "relative",
          selected &&
            (S === "p" || S === "r") &&
            "ring-[1.5px] ring-(--play-fixed) ring-offset-3 ring-offset-(--play-ground-color)",
          number < 10 ? "text-[1.25rem]" : "text-[1.15625rem]",
        )}
        style={{ scale: selected ? SELECTED_PAD_NUMBER_SCALE : 1 }}
      >
        <span style={{ scale: selected && S === "q" ? 0.86 : 1 }}>
          {number}
        </span>
        {selected && S === "q" && (
          <span className="absolute inset-[3px] rounded-full border border-(--play-own-color)" />
        )}
      </span>
    </span>
  );
}
