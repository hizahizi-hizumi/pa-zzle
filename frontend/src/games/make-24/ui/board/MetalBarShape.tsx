import {
  METAL_BAR_BEVEL,
  type MetalBarSize,
  type MetalBarTone,
  metalBarToneFills,
} from "@/games/make-24/ui/board/metal-bar";

type MetalBarShapeProps = {
  size: MetalBarSize;
  tone: MetalBarTone;
};

/** 上から見た、鋳た金属の塊。左上から光が当たる斜面と、数を刻む平らな上の面で描く。 */
export function MetalBarShape({
  size: { width, height },
  tone,
}: MetalBarShapeProps) {
  const fills = metalBarToneFills[tone];
  const bevel = METAL_BAR_BEVEL;
  const right = width - bevel;
  const bottom = height - bevel;
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} ${height}`}
      className="absolute inset-0 size-full overflow-hidden rounded-[1.6cqw]"
    >
      {/* 斜面と上の面の境に下地がのぞかないよう、上の面の色を全体に敷いてから斜面を重ねる。 */}
      <rect className={fills.plate} width={width} height={height} />
      <path
        className={fills.top}
        d={`M0 0H${width}L${right} ${bevel}H${bevel}Z`}
      />
      <path
        className={fills.left}
        d={`M0 0L${bevel} ${bevel}V${bottom}L0 ${height}Z`}
      />
      <path
        className={fills.right}
        d={`M${width} 0V${height}L${right} ${bottom}V${bevel}Z`}
      />
      <path
        className={fills.bottom}
        d={`M0 ${height}L${bevel} ${bottom}H${right}L${width} ${height}Z`}
      />
    </svg>
  );
}
