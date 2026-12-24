import type { Make24Rational } from "@/games/make-24/puzzle/rational";
import {
  FRACTION_DIGIT_SCALE,
  getFormulaValueScale,
} from "@/games/make-24/ui/board/formula-layout";
import { formatMake24RationalName } from "@/games/make-24/ui/board/formula-names";

type FormulaValueProps = {
  value: Make24Rational;
};

export function FormulaValue({ value }: FormulaValueProps) {
  const { numerator, denominator } = value;
  const magnitude = Math.abs(numerator);
  return (
    <span
      className="whitespace-nowrap"
      style={{ fontSize: `${getFormulaValueScale(value)}em` }}
    >
      <span className="sr-only">{formatMake24RationalName(value)}</span>
      <span aria-hidden="true" className="inline-flex items-center">
        {numerator < 0 && <span>−</span>}
        {denominator === 1 ? (
          <span>{magnitude}</span>
        ) : (
          <span
            className="inline-flex flex-col items-center"
            style={{ fontSize: `${FRACTION_DIGIT_SCALE}em` }}
          >
            <span className="px-[0.08em]">{magnitude}</span>
            <span className="my-[0.08em] h-[0.09em] w-full bg-current" />
            <span className="px-[0.08em]">{denominator}</span>
          </span>
        )}
      </span>
    </span>
  );
}
