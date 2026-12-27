import { solitaireToneClassNames } from "@/games/solitaire/ui/solitaire-tone";
import { cn } from "@/lib/utils";

type SolitaireStockRecycleMarkProps = {
  size: number;
};

// 半透明の印で線の重なりだけが濃くならないよう、1つの形で描く。
export function SolitaireStockRecycleMark({
  size,
}: SolitaireStockRecycleMarkProps) {
  return (
    <svg
      aria-hidden="true"
      data-stock-recycle-mark=""
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn(
        "inline-block shrink-0",
        solitaireToneClassNames.stockRecycleMark,
      )}
    >
      <path d="M24 30H52A6 6 0 0 1 58 36V80A6 6 0 0 1 52 86H24A6 6 0 0 1 18 80V36A6 6 0 0 1 24 30ZM32 30V22A6 6 0 0 1 38 16H66A6 6 0 0 1 72 22V66A6 6 0 0 1 66 72H58M48 58H28M36 50L28 58L36 66" />
    </svg>
  );
}
