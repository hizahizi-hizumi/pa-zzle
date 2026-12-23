import type { Make24WorldCard } from "@/games/make-24/ui/worlds/world-contract";

type WorldNumberProps = {
  value: Make24WorldCard["value"];
  /** 1行に使ってよい幅（em）。けた数の多い数は、この幅に収まるまで字を縮める。 */
  maxWidthEm?: number;
};

const DIGIT_WIDTH_EM = 0.64;
const FRACTION_SCALE = 0.56;

/** 整数・分数・マイナスの数。字の大きさ・色・書体は親から受け継ぐ。分数は分子と分母を縦に重ね、整数とほぼ同じ高さに収める。 */
export function WorldNumber({ value, maxWidthEm = 2.3 }: WorldNumberProps) {
  const { numerator, denominator } = value;
  const magnitude = Math.abs(numerator);
  const integral = denominator === 1;
  const scale = integral ? 1 : FRACTION_SCALE;
  const digitCount =
    Math.max(
      String(magnitude).length,
      integral ? 0 : String(denominator).length,
    ) + (numerator < 0 ? 1 : 0);
  const fitted = Math.min(scale, maxWidthEm / (digitCount * DIGIT_WIDTH_EM));
  return (
    <span
      className="inline-flex items-center whitespace-nowrap tabular-nums leading-none"
      style={{ fontSize: `${fitted}em` }}
    >
      {numerator < 0 && <span>−</span>}
      {integral ? (
        <span>{magnitude}</span>
      ) : (
        <span className="inline-flex flex-col items-center">
          <span className="px-[0.12em]">{magnitude}</span>
          <span className="my-[0.06em] h-[0.09em] w-full bg-current" />
          <span className="px-[0.12em]">{denominator}</span>
        </span>
      )}
    </span>
  );
}
