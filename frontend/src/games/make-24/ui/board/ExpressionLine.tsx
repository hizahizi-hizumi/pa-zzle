import {
  formatMake24Expression,
  type Make24Expression,
} from "@/games/make-24/puzzle/expression";

type ExpressionLineProps = {
  expression: Make24Expression;
  /** 盤面の幅に対する長さ（cqw）。式が `width` に入らないときだけ、字を縮める。 */
  fontSize: number;
  width: number;
};

/** 数字・記号・括弧をならした1字の幅（em）。 */
const CHARACTER_WIDTH_EM = 0.62;

export function ExpressionLine({
  expression,
  fontSize,
  width,
}: ExpressionLineProps) {
  const text = formatMake24Expression(expression);
  const fitted = width / (text.length * CHARACTER_WIDTH_EM);

  return (
    <span
      className="whitespace-nowrap font-semibold tabular-nums leading-none"
      style={{ fontSize: `${Math.min(fontSize, fitted)}cqw` }}
    >
      {text}
    </span>
  );
}
