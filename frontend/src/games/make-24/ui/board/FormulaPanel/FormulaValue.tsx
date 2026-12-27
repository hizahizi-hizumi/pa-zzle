import type { Make24Rational } from "@/games/make-24/puzzle/rational";
import { formatMake24RationalName } from "@/games/make-24/ui/board/formula-names";
import { cn } from "@/lib/utils";

type FormulaValueProps = {
  value: Make24Rational;
};

export function FormulaValue({ value }: FormulaValueProps) {
  const { numerator, denominator } = value;
  const magnitude = Math.abs(numerator);
  return (
    <span className="whitespace-nowrap">
      <span className="sr-only">{formatMake24RationalName(value)}</span>
      <span aria-hidden="true" className="flex items-center">
        {numerator < 0 && <span className="mr-[0.033em]">−</span>}
        {denominator === 1 ? (
          <span>{magnitude}</span>
        ) : (
          <span
            className={cn(
              // 分子と分母を重ねた高さが、式との間の線に掛からない大きさにする。
              "flex flex-col items-center px-[0.067em] text-[0.68em]",
              "leading-[1.167]",
            )}
          >
            <span>{magnitude}</span>
            <span className="h-[0.067em] w-[calc(100%+0.134em)] bg-current" />
            <span>{denominator}</span>
          </span>
        )}
      </span>
    </span>
  );
}
