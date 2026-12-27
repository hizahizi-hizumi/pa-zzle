import { playPartStyles } from "@/components/play-part-styles";
import { V } from "@/games/number-snake/ui/board/board-geometry";
import { cn } from "@/lib/utils";

type NumberSnakePadNumberProps = {
  number: number;
  selected: boolean;
  /** 広い画面で、押す範囲が正方形になる。 */
  fillsButton: boolean;
};

/** まだ置いていない、胴の1切れ。親の大きさいっぱいに描く。 */
export function NumberSnakePadNumber({
  number,
  selected,
  fillsButton,
}: NumberSnakePadNumberProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute inset-x-0 inset-y-1 flex items-center justify-center",
        fillsButton && "lg:inset-y-0",
        selected && (V === "now" || V === "c") && playPartStyles.selectedFace,
      )}
    >
      <span
        className={cn(
          playPartStyles.touch,
          playPartStyles.own,
          "flex size-9 items-center justify-center rounded-full leading-none",
          selected &&
            (V === "r" || V === "n") &&
            "ring-2 ring-(--play-own-color) ring-offset-3 ring-offset-(--play-ground-color)",
          "transition-[scale] duration-200 motion-reduce:transition-none",
          selected && V === "s" && "scale-[1.28]",
          selected && V === "t" && "scale-[1.45]",
          number < 10 ? "text-[1.25rem]" : "text-[1.15625rem]",
        )}
      >
        {number}
      </span>
    </span>
  );
}
