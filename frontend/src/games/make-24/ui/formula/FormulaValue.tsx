import type { Make24Rational } from "@/games/make-24/puzzle/rational";
import { formatMake24RationalName } from "@/games/make-24/ui/formula/formula-names";

type FormulaValueProps = {
  value: Make24Rational;
};

export function FormulaValue({ value }: FormulaValueProps) {
  const { numerator, denominator } = value;
  const magnitude = Math.abs(numerator);
  return (
    <span className="font-semibold tabular-nums leading-none">
      <span className="sr-only">{formatMake24RationalName(value)}</span>
      <span aria-hidden="true" className="inline-flex items-center gap-[0.1em]">
        {numerator < 0 && <span>−</span>}
        {denominator === 1 ? (
          <span>{magnitude}</span>
        ) : (
          <span className="inline-flex flex-col items-center text-[0.8em]">
            <span className="px-[0.15em]">{magnitude}</span>
            <span className="my-[0.1em] h-[0.08em] w-full bg-current" />
            <span className="px-[0.15em]">{denominator}</span>
          </span>
        )}
      </span>
    </span>
  );
}
