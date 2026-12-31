import { cn } from "@/lib/utils";

type FormulaCaretProps = {
  /** 載せた字のどちらの端に立てるか。 */
  side: "left" | "right";
  /** その端からの隔たり。 */
  offsetEm: number;
};

export function FormulaCaret({ side, offsetEm }: FormulaCaretProps) {
  return (
    <span
      aria-hidden="true"
      data-clear="vanish"
      className={cn(
        "absolute inset-y-0 w-0.5 bg-play-given group-data-cleared/clear:opacity-0",
        side === "left" ? "-translate-x-1/2" : "translate-x-1/2",
      )}
      style={{ [side]: `${-offsetEm}em` }}
    />
  );
}
