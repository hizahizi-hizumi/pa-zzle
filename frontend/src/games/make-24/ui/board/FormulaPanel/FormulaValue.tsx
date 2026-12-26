import type { Make24Rational } from "@/games/make-24/puzzle/rational";
import type { FormulaPaperLayout } from "@/games/make-24/ui/board/formula-layout";
import { formatMake24RationalName } from "@/games/make-24/ui/board/formula-names";
import { cn } from "@/lib/utils";

type FormulaValueProps = {
  value: Make24Rational;
  layout: FormulaPaperLayout;
};

/** 分子と分母を重ねた高さが、答えの段に収まる字の大きさ。 */
const fractionSizeClassNames = {
  play: "text-[0.68em]",
  figure: "text-[0.54em]",
} as const satisfies Record<FormulaPaperLayout, string>;

export function FormulaValue({ value, layout }: FormulaValueProps) {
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
              "flex flex-col items-center px-[0.067em]",
              fractionSizeClassNames[layout],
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
