import type { CSSProperties } from "react";

import type { Make24Rational } from "@/games/make-24/puzzle/rational";

type Make24NumberFaceProps = {
  value: Make24Rational;
};

/** 数字1字の幅（em）。どのけた数でも札の幅に収まるよう、字の大きさをけた数から決める。 */
const DIGIT_WIDTH_EM = 0.64;

function getNumberFontSize(
  { numerator, denominator }: Make24Rational,
  maximumHeight: string,
): string {
  const digitCount = Math.max(
    String(Math.abs(numerator)).length,
    String(denominator).length,
  );
  const characterCount = digitCount + (numerator < 0 ? 1 : 0);
  return `min(${maximumHeight}, 84cqw / ${characterCount * DIGIT_WIDTH_EM})`;
}

export function Make24NumberFace({ value }: Make24NumberFaceProps) {
  const { numerator, denominator } = value;
  const magnitude = Math.abs(numerator);
  const style: CSSProperties = {
    fontSize: getNumberFontSize(value, denominator === 1 ? "40cqh" : "23cqh"),
  };

  return (
    <span
      className="flex items-center gap-[0.12em] font-bold tabular-nums leading-none"
      style={style}
    >
      {numerator < 0 && <span>−</span>}
      {denominator === 1 ? (
        <span>{magnitude}</span>
      ) : (
        <span className="flex flex-col items-center">
          <span className="px-[0.12em]">{magnitude}</span>
          <span className="my-[0.1em] h-[max(2px,0.08em)] w-full bg-current" />
          <span className="px-[0.12em]">{denominator}</span>
        </span>
      )}
    </span>
  );
}
