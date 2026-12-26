import { playPartStyles } from "@/components/play-part-styles";
import { cn } from "@/lib/utils";

type NumberSnakePadNumberProps = { number: number; selected: boolean };

/** まだ置いていない、胴の1切れ。親の大きさいっぱいに描く。 */
export function NumberSnakePadNumber({
  number,
  selected,
}: NumberSnakePadNumberProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute inset-0 flex items-center justify-center",
        selected && playPartStyles.selectedFace,
      )}
    >
      <span
        className={cn(
          playPartStyles.outlinedTouch,
          playPartStyles.own,
          "flex size-[calc(--spacing(9)+var(--border-width-play-line))] items-center justify-center rounded-full bg-(--snake-body) font-semibold leading-none",
          number < 10 ? "text-[1.25rem]" : "text-[1.15625rem]",
        )}
      >
        {number}
      </span>
    </span>
  );
}
