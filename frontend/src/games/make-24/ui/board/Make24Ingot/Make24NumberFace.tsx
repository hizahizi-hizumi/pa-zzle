import type { Make24Rational } from "@/games/make-24/puzzle/rational";

type Make24NumberFaceProps = {
  value: Make24Rational;
};

/** 数字1字の幅（em）。どのけた数でも上の面に収まるよう、字の大きさをけた数から決める。 */
const DIGIT_WIDTH_EM = 0.64;
const SIGN_GAP_EM = 0.12;
/** 分数の横棒は、数の左右へ少しはみ出す。 */
const FRACTION_BAR_OVERHANG_EM = 0.24;
const NUMBER_WIDTH = 35;
const INTEGER_FONT_SIZE = 15.5;
/** 分子・分母・式の3段でも、整数と式の2段と同じくらいの余白を上の面に残す大きさ。 */
const FRACTION_FONT_SIZE = 8.2;

export function Make24NumberFace({ value }: Make24NumberFaceProps) {
  const { numerator, denominator } = value;
  const magnitude = Math.abs(numerator);
  const integral = denominator === 1;
  const digitCount = Math.max(
    String(magnitude).length,
    String(denominator).length,
  );
  const signGapEm = numerator < 0 ? SIGN_GAP_EM : 0;
  const characterCount = digitCount + (numerator < 0 ? 1 : 0);
  const widthEm =
    characterCount * DIGIT_WIDTH_EM +
    signGapEm +
    (integral ? 0 : FRACTION_BAR_OVERHANG_EM);
  const fontSize = Math.min(
    integral ? INTEGER_FONT_SIZE : FRACTION_FONT_SIZE,
    NUMBER_WIDTH / widthEm,
  );

  return (
    <span
      className="flex items-center gap-[0.12em] font-bold tabular-nums leading-none"
      style={{ fontSize: `${fontSize}cqw` }}
    >
      {numerator < 0 && <span>−</span>}
      {integral ? (
        <span>{magnitude}</span>
      ) : (
        <span className="flex flex-col items-center pb-[0.1em] leading-[0.8]">
          <span className="px-[0.12em]">{magnitude}</span>
          {/* 数字は行の中で上に寄るので、横棒の上下の間が同じに見えるよう、下を広くする。 */}
          <span className="mt-[0.07em] mb-[0.13em] w-full border-current border-t-2" />
          <span className="px-[0.12em]">{denominator}</span>
        </span>
      )}
    </span>
  );
}
