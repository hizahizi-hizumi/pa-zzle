import { cn } from "@/lib/utils";

export type NumberSnakeBeadView = {
  number: number;
  given: boolean;
  separated: boolean;
  /** 選んでいる数字か、その数字が続く先。 */
  ringed: boolean;
};

/** 離れた数字を赤くした後も、押すと外れる置いた数字を見分けられるよう、釉の濃淡の違いは残す。 */
function getGlazeClassName({ given, separated }: NumberSnakeBeadView): string {
  if (given) {
    return cn(
      "text-(--bead-given-ink)",
      separated ? "bg-(--bead-separated)" : "bg-(--bead-given)",
    );
  }
  return cn(
    "bg-(--bead-placed)",
    separated
      ? "text-(--bead-separated) inset-ring-2 inset-ring-(--bead-separated)"
      : "text-(--bead-placed-ink)",
  );
}

/** 数字を刻んだ陶の玉。親の大きさいっぱいに描き、字の大きさは親から継ぐ。 */
export function NumberSnakeBead(view: NumberSnakeBeadView) {
  const { number, given, ringed } = view;
  return (
    <span aria-hidden="true" className="relative block size-full">
      {ringed && (
        <span
          data-ring=""
          className="absolute inset-0 rounded-full inset-ring-[max(2px,0.12em)] inset-ring-(--bead-cord)"
        />
      )}
      <span
        data-bead={number}
        className={cn(
          "absolute inset-[9%] flex items-center justify-center rounded-full font-bold font-sans tabular-nums leading-none tracking-tighter shadow-[inset_0_-0.14em_0.2em_rgb(40_25_5/0.22),0_0.07em_0.12em_rgb(70_45_10/0.5)]",
          given
            ? "bg-[radial-gradient(ellipse_at_32%_14%,rgb(255_255_255/0.38),transparent_38%)]"
            : "bg-[radial-gradient(ellipse_at_32%_14%,rgb(255_255_255/0.9),transparent_38%)]",
          getGlazeClassName(view),
        )}
      >
        {number}
      </span>
    </span>
  );
}
