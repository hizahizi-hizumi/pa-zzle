type SolitaireStockRecycleMarkProps = {
  /** 一辺の長さ（px）。 */
  size: number;
};

/**
 * 空の山札の跡に出す、捨て札を山札へ戻せる印。重ねた札の束と、捨て札の側（右）から山札の側（左）へ向く矢印で描き、
 * アプリの操作の印（回る矢印の「もう一度」「リセット」など）と形で分ける。
 * 線は1つの形で描き、跡の印の半透明の色でも重なった所だけが濃くならないようにする。
 */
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
      strokeWidth={7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="inline-block shrink-0"
    >
      <path d="M24 30H52A6 6 0 0 1 58 36V80A6 6 0 0 1 52 86H24A6 6 0 0 1 18 80V36A6 6 0 0 1 24 30ZM32 30V22A6 6 0 0 1 38 16H66A6 6 0 0 1 72 22V66A6 6 0 0 1 66 72H58M48 58H28M36 50L28 58L36 66" />
    </svg>
  );
}
