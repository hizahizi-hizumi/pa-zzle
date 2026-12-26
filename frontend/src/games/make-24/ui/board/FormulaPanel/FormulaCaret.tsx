import { cn } from "@/lib/utils";

type FormulaCaretProps = {
  /** 載せた字のどちらの端に立てるか。 */
  side: "left" | "right";
  /** その端からの隔たり。 */
  offsetEm: number;
  blinks: boolean;
};

export function FormulaCaret({ side, offsetEm, blinks }: FormulaCaretProps) {
  return (
    <span
      aria-hidden="true"
      data-formula-caret
      className={cn(
        "absolute inset-y-0 w-[3px] bg-play-given",
        blinks && "animate-pulse motion-reduce:animate-none",
        side === "left" ? "-translate-x-1/2" : "translate-x-1/2",
      )}
      style={{ [side]: `${-offsetEm}em` }}
    />
  );
}
