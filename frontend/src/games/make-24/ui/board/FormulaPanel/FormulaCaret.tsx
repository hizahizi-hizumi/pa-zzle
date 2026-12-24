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
        "absolute top-1/2 h-[1.16em] w-[3px] -translate-y-1/2 rounded-full bg-[#2f6fed]",
        blinks && "animate-pulse motion-reduce:animate-none",
        side === "left" ? "-translate-x-1/2" : "translate-x-1/2",
      )}
      style={{ [side]: `${-offsetEm}em` }}
    />
  );
}
