import { playPartStyles } from "@/components/play-part-styles";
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
        selected && playPartStyles.selectedFace,
      )}
    >
      <span
        className={cn(
          playPartStyles.touch,
          playPartStyles.own,
          "flex size-9 items-center justify-center rounded-full leading-none",
          number < 10 ? "text-[1.25rem]" : "text-[1.15625rem]",
        )}
      >
        {number}
      </span>
    </span>
  );
}
