type MiscalculationLinesProps = {
  columnCount: number;
  boardHeight: number;
  miscalculatedColumns: readonly number[];
};

const LINE_WIDTH = 3;

/** 足し算が合わない桁の、答えの下の線。マスに重ねる印に隠れないよう、マスより後に描く。 */
export function MiscalculationLines({
  columnCount,
  boardHeight,
  miscalculatedColumns,
}: MiscalculationLinesProps) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg"
    >
      {miscalculatedColumns.map((column) => (
        <span
          key={column}
          data-fukumenzan-miscalculated=""
          className="absolute bottom-0 bg-play-wrong"
          style={{
            left: `${(100 * column) / columnCount}%`,
            width: `${100 / columnCount}%`,
            height: `max(${(100 * LINE_WIDTH) / boardHeight}%, ${LINE_WIDTH}px)`,
          }}
        />
      ))}
    </span>
  );
}
