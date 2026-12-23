import { WorldNumber } from "@/games/make-24/ui/worlds/WorldNumber";
import type { Make24WorldCard } from "@/games/make-24/ui/worlds/world-contract";
import { cn } from "@/lib/utils";

/** 塊に打ち刻んだ数と、そこまでの式。 */
export function StruckFace({ card }: { card: Make24WorldCard }) {
  const { value, expressionText } = card;
  // 分数は2段になるので、式が塊の縁にかからない高さまで詰める。
  const numberSize = !expressionText ? 20 : value.denominator === 1 ? 17 : 14.5;
  return (
    <>
      <span
        className={cn(value.denominator !== 1 && "-mt-[2.4cqw]")}
        style={{ fontSize: `${numberSize}cqw` }}
      >
        <WorldNumber value={value} maxWidthEm={2.35} />
      </span>
      {expressionText && (
        <span
          className="mt-[1.3cqw] whitespace-nowrap font-bold"
          style={{
            fontSize: `${Math.min(5.8, 38 / (expressionText.length * 0.6))}cqw`,
          }}
        >
          {expressionText}
        </span>
      )}
    </>
  );
}
