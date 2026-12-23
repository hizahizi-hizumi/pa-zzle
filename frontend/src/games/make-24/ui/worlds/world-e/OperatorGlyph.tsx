/** 線の太さがそろった計算記号。 */
export function OperatorGlyph({
  symbol,
  size,
}: {
  symbol: string;
  size: string;
}) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      style={{ width: size, height: size }}
      fill="currentColor"
    >
      {symbol === "×" ? (
        <g transform="rotate(45 10 10)">
          <rect x="0" y="8" width="20" height="4" />
          <rect x="8" y="0" width="4" height="20" />
        </g>
      ) : (
        <rect x="1" y="8" width="18" height="4" />
      )}
      {symbol === "+" && <rect x="8" y="1" width="4" height="18" />}
      {symbol === "÷" && (
        <>
          <circle cx="10" cy="3" r="2.6" />
          <circle cx="10" cy="17" r="2.6" />
        </>
      )}
    </svg>
  );
}
