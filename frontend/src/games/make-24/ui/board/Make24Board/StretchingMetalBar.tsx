import {
  METAL_BAR_BEVEL,
  METAL_BAR_CORNER_RADIUS,
  type MetalBarSize,
  type MetalBarTone,
  metalBarToneFills,
} from "@/games/make-24/ui/board/metal-bar";

type StretchingMetalBarProps = {
  size: MetalBarSize;
  /** 下から順に重ねる色。 */
  tones: readonly MetalBarTone[];
};

/** 胴と両端の間に隙間が見えないよう、胴を両端の下へ少し入れる。 */
const BODY_OVERLAP = 0.5;

/** 角の丸みと、斜面の境の対角線が交わる所。 */
const CORNER_CUT = METAL_BAR_CORNER_RADIUS * (1 - Math.SQRT1_2);

/**
 * 左右へ広げられる金属の塊。両端の斜面の幅を保つため、横に伸ばす胴（`data-bar-body`）と、動かすだけの両端
 * （`data-bar-end`）に分ける。継ぎ目がずれて見えないよう、1つの SVG の中に描く。
 */
export function StretchingMetalBar({
  size: { width, height },
  tones,
}: StretchingMetalBarProps) {
  const bevel = METAL_BAR_BEVEL;
  const radius = METAL_BAR_CORNER_RADIUS;
  const cut = CORNER_CUT;
  const bottom = height - bevel;
  const bodyLeft = bevel - BODY_OVERLAP;
  const bodyWidth = width - bodyLeft * 2;
  const corner = `A${radius} ${radius} 0 0`;
  const topCorner = `M${cut} ${cut}${corner} 1 ${radius} 0H${bevel}V${bevel}Z`;
  const bottomCorner = `M${cut} ${height - cut}${corner} 0 ${radius} ${height}H${bevel}V${bottom}Z`;
  const side = `M0 ${radius}${corner} 1 ${cut} ${cut}L${bevel} ${bevel}V${bottom}L${cut} ${height - cut}${corner} 1 0 ${height - radius}Z`;

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} ${height}`}
      className="absolute inset-0 size-full"
    >
      {tones.map((tone, layer) => {
        const fills = metalBarToneFills[tone];
        return (
          <g
            key={tone}
            data-bar-tone={tone}
            className={layer === 0 ? undefined : "opacity-0"}
          >
            <g data-bar-body className="origin-center [transform-box:view-box]">
              <rect
                className={fills.top}
                x={bodyLeft}
                width={bodyWidth}
                height={bevel}
              />
              <rect
                className={fills.bottom}
                x={bodyLeft}
                y={bottom}
                width={bodyWidth}
                height={bevel}
              />
              <rect
                className={fills.plate}
                x={bodyLeft}
                y={bevel}
                width={bodyWidth}
                height={bottom - bevel}
              />
            </g>
            <g data-bar-end="left">
              <path className={fills.top} d={topCorner} />
              <path className={fills.bottom} d={bottomCorner} />
              <path className={fills.left} d={side} />
            </g>
            <g data-bar-end="right">
              <g transform={`translate(${width} 0) scale(-1 1)`}>
                <path className={fills.top} d={topCorner} />
                <path className={fills.bottom} d={bottomCorner} />
                <path className={fills.right} d={side} />
              </g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
