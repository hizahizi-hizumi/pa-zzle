type ShuttleParkingFloorProps = {
  size: number;
};

/** 区画の角に引く白線の、角からの長さ。 */
const CORNER_ARM = 0.17;

/** 駐車場の路面。車の列と行を目で追えるよう、薄い線を通し、角だけを白くする。 */
export function ShuttleParkingFloor({ size }: ShuttleParkingFloorProps) {
  const lines = Array.from({ length: size + 1 }, (_, index) => index);
  const clamp = (value: number) => Math.min(size, Math.max(0, value));
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="absolute inset-0 size-full overflow-visible stroke-white"
      strokeWidth="0.035"
    >
      <path
        d={lines.map((line) => `M${line} 0V${size}M0 ${line}H${size}`).join("")}
        strokeOpacity="0.1"
      />
      <path
        d={lines
          .flatMap((row) =>
            lines.map(
              (column) =>
                `M${column} ${clamp(row - CORNER_ARM)}V${clamp(row + CORNER_ARM)}M${clamp(column - CORNER_ARM)} ${row}H${clamp(column + CORNER_ARM)}`,
            ),
          )
          .join("")}
        strokeOpacity="0.5"
      />
    </svg>
  );
}
