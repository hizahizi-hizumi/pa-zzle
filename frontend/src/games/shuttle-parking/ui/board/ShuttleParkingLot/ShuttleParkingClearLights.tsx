type ShuttleParkingClearLightsProps = {
  size: number;
  /** 左下の角から順に、繰り返して使う。 */
  fills: readonly string[];
};

/** 空になった駐車場を、左下の角から右上の角へ照らす明かり。普段は見せない。 */
export function ShuttleParkingClearLights({
  size,
  fills,
}: ShuttleParkingClearLightsProps) {
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    >
      {Array.from({ length: size * 2 - 1 }, (_, step) => (
        <g
          // biome-ignore lint/suspicious/noArrayIndexKey: 照らす順番で決まる
          key={step}
          data-clear-light=""
          opacity="0"
          fill={fills[step % fills.length]}
        >
          {Array.from({ length: size }, (_, column) => ({
            column,
            row: size - 1 - (step - column),
          }))
            .filter(({ row }) => row >= 0 && row < size)
            .map(({ column, row }) => (
              <rect
                key={column}
                x={column + 0.08}
                y={row + 0.08}
                width="0.84"
                height="0.84"
                rx="0.2"
              />
            ))}
        </g>
      ))}
    </svg>
  );
}
