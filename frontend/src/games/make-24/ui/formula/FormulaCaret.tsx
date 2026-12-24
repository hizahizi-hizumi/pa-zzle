import { cn } from "@/lib/utils";

type FormulaCaretProps = {
  /** 載せた字のどちらの端に立てるか。 */
  side: "left" | "right";
};

export function FormulaCaret({ side }: FormulaCaretProps) {
  return (
    <span
      aria-hidden="true"
      data-formula-caret
      className={cn(
        "absolute top-1/2 h-[1.24em] w-[3px] -translate-y-1/2 animate-pulse rounded-full bg-[#2f6fed] motion-reduce:animate-none",
        side === "left" ? "left-0 -translate-x-1/2" : "right-0 translate-x-1/2",
      )}
    />
  );
}
