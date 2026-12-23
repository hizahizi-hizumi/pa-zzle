type LotMemoProps = {
  size: number;
  memo: readonly number[];
};

const columnCountBySize: Readonly<Record<number, number>> = {
  2: 2,
  3: 3,
  4: 2,
  5: 3,
  6: 3,
};
const widestColumnCount = 3;

/** 数字を読まなくても位置で分かるよう、高さごとに書く所を決めておく。 */
export function LotMemo({ size, memo }: LotMemoProps) {
  const columnCount = columnCountBySize[size] ?? widestColumnCount;
  const rowCount = Math.ceil(size / columnCount);
  return (
    <span
      aria-hidden="true"
      className="absolute inset-[4%] grid [container-type:size]"
      style={{
        gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rowCount}, minmax(0, 1fr))`,
      }}
    >
      {Array.from({ length: size }, (_, index) => index + 1).map((height) => (
        <span
          key={height}
          className="flex items-center justify-center font-bold text-(--city-memo) tabular-nums leading-none"
          style={{
            fontSize: `calc(${100 / Math.max(columnCount, rowCount)}cqmin * 0.92)`,
          }}
        >
          {memo.includes(height) ? height : null}
        </span>
      ))}
    </span>
  );
}
