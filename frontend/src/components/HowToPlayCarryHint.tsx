type HintPoint = { x: number; y: number };

/** 置く先・駒・手元のどの上でも読めるよう、濃い線の下に明るい線を敷く。 */
const lines = [
  { color: "rgb(255 255 255 / 0.9)", width: 5 },
  { color: "rgb(0 0 0 / 0.72)", width: 2 },
] as const;

const ARROW_HEAD_PX = 9;
const ARROW_HEAD_HALF_WIDTH_PX = ARROW_HEAD_PX * 0.7;

type HowToPlayCarryHintProps = {
  /** 運ぶ物から出る矢印の始まりと先。盤面の左上を原点にした px。 */
  arrowStart: HintPoint;
  arrowEnd: HintPoint;
  /** 置いた姿の輪郭。`transform` は、輪郭の座標を盤面の px に直す。 */
  outline: { path: string; transform: string };
};

/** 運ぶ手の手がかり。置く先に置いた姿の輪郭を描き、運ぶ物から矢印でつなぐ。盤面と同じ大きさの要素の中に置く。 */
export function HowToPlayCarryHint({
  arrowStart,
  arrowEnd,
  outline,
}: HowToPlayCarryHintProps) {
  const length = Math.hypot(
    arrowEnd.x - arrowStart.x,
    arrowEnd.y - arrowStart.y,
  );
  const unit = {
    x: (arrowEnd.x - arrowStart.x) / length,
    y: (arrowEnd.y - arrowStart.y) / length,
  };
  const neck = {
    x: arrowEnd.x - unit.x * ARROW_HEAD_PX,
    y: arrowEnd.y - unit.y * ARROW_HEAD_PX,
  };
  const side = {
    x: unit.y * ARROW_HEAD_HALF_WIDTH_PX,
    y: unit.x * ARROW_HEAD_HALF_WIDTH_PX,
  };
  const head = [
    arrowEnd,
    { x: neck.x - side.x, y: neck.y + side.y },
    { x: neck.x + side.x, y: neck.y - side.y },
  ]
    .map(({ x, y }) => `${x},${y}`)
    .join(" ");
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      {lines.map(({ color, width }) => (
        <g
          key={color}
          fill="none"
          stroke={color}
          strokeWidth={width}
          strokeLinejoin="round"
        >
          <path
            d={outline.path}
            transform={outline.transform}
            strokeDasharray="5 4"
            vectorEffect="non-scaling-stroke"
          />
          <line x1={arrowStart.x} y1={arrowStart.y} x2={neck.x} y2={neck.y} />
          <polygon points={head} fill={color} />
        </g>
      ))}
    </svg>
  );
}
