import { cn } from "@/lib/utils";

type FormulaCaretProps = {
  /** 載せた字のどちらの端に立てるか。 */
  side: "left" | "right";
  blinks: boolean;
};

export function FormulaCaret({ side, blinks }: FormulaCaretProps) {
  return (
    <span
      aria-hidden="true"
      data-formula-caret
      className={cn(
        "absolute top-1/2 h-[1.24em] w-[3px] -translate-y-1/2 rounded-full bg-[#2f6fed]",
        blinks && "animate-pulse motion-reduce:animate-none",
        side === "left" ? "left-0 -translate-x-1/2" : "right-0 translate-x-1/2",
      )}
    />
  );
}
