import type { Make24WorldCard } from "@/games/make-24/ui/worlds/world-contract";

const DIGIT_WIDTH_EM = 0.64;
const FRACTION_SCALE = 0.56;
/** 分数では、マイナスが横棒とつながって見えないよう間を空ける。 */
const MINUS_WIDTH_EM = { integral: 0.6, fraction: 0.8 };
const FRACTION_BAR_OVERHANG_EM = 0.2;

/** 板に刻んだ数。字の大きさは親の `font-size` を上限に、`maxWidthEm` に収まるまで縮める。 */
export function WatchNumber({
  value: { numerator, denominator },
  maxWidthEm,
}: {
  value: Make24WorldCard["value"];
  maxWidthEm: number;
}) {
  const magnitude = Math.abs(numerator);
  const negative = numerator < 0;
  const integral = denominator === 1;
  const digits = Math.max(
    String(magnitude).length,
    integral ? 0 : String(denominator).length,
  );
  const width =
    digits * DIGIT_WIDTH_EM +
    (integral ? 0 : FRACTION_BAR_OVERHANG_EM) +
    (negative ? MINUS_WIDTH_EM[integral ? "integral" : "fraction"] : 0);
  return (
    <span
      className="inline-flex items-center whitespace-nowrap tabular-nums leading-none"
      style={{
        fontSize: `${Math.min(integral ? 1 : FRACTION_SCALE, maxWidthEm / width)}em`,
      }}
    >
      {negative && <span className={integral ? "" : "mr-[0.2em]"}>−</span>}
      {integral ? (
        <span>{magnitude}</span>
      ) : (
        <span className="inline-flex flex-col items-center">
          <span className="px-[0.1em]">{magnitude}</span>
          <span className="my-[0.06em] h-[0.09em] w-full bg-current" />
          <span className="px-[0.1em]">{denominator}</span>
        </span>
      )}
    </span>
  );
}
