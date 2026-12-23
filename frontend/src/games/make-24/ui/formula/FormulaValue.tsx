import type { Make24Rational } from "@/games/make-24/puzzle/rational";

type FormulaValueProps = {
  value: Make24Rational;
};

export function FormulaValue({
  value: { numerator, denominator },
}: FormulaValueProps) {
  const magnitude = Math.abs(numerator);
  return (
    <span className="inline-flex items-center gap-[0.1em] font-semibold tabular-nums leading-none">
      {numerator < 0 && <span>−</span>}
      {denominator === 1 ? (
        <span>{magnitude}</span>
      ) : (
        <>
          <span className="sr-only">{`${denominator}分の${magnitude}`}</span>
          <span
            aria-hidden="true"
            className="inline-flex flex-col items-center text-[0.8em]"
          >
            <span className="px-[0.15em]">{magnitude}</span>
            <span className="my-[0.1em] h-[0.08em] w-full bg-current" />
            <span className="px-[0.15em]">{denominator}</span>
          </span>
        </>
      )}
    </span>
  );
}
