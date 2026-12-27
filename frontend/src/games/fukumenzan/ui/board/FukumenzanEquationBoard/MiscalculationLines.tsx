type MiscalculationLinesProps = {
  columnCount: number;
  boardHeight: number;
  miscalculatedColumns: readonly number[];
};

const LINE_WIDTH = 3;

/** 隣の桁の線とつながって1本に見えないよう、線の左右に空ける幅。桁の幅に対する比。 */
const LINE_SIDE_GAP = 0.18;

/** 足し算が合わない桁の、答えの下の線。マスに重ねる印に隠れないよう、マスより後に描く。 */
export function MiscalculationLines({
  columnCount,
  boardHeight,
  miscalculatedColumns,
}: MiscalculationLinesProps) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {miscalculatedColumns.map((column) => (
        <span
          key={column}
          data-fukumenzan-miscalculated=""
          className="absolute bottom-0 bg-play-wrong"
          style={{
            left: `${(100 * (column + LINE_SIDE_GAP)) / columnCount}%`,
            width: `${(100 * (1 - 2 * LINE_SIDE_GAP)) / columnCount}%`,
            height: `max(${(100 * LINE_WIDTH) / boardHeight}%, ${LINE_WIDTH}px)`,
          }}
        />
      ))}
    </span>
  );
}
