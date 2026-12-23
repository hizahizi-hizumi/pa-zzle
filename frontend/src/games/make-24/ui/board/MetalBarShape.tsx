import type { Make24BoardRect } from "@/games/make-24/ui/board/board-geometry";

export type MetalBarTone = "silver" | "cold" | "hot" | "molten" | "gold";

type MetalBarShapeProps = {
  size: Pick<Make24BoardRect, "width" | "height">;
  tone: MetalBarTone;
};

/** 上の面のまわりに見える斜面の幅（盤面の幅に対する cqw）。 */
const BEVEL = 3.4;

const CORNER_RADIUS = 1.6;

const toneFills = {
  silver: {
    top: "fill-(--workshop-silver-top)",
    left: "fill-(--workshop-silver-left)",
    right: "fill-(--workshop-silver-right)",
    bottom: "fill-(--workshop-silver-bottom)",
    plate: "fill-(--workshop-silver-plate)",
  },
  cold: {
    top: "fill-(--workshop-cold-top)",
    left: "fill-(--workshop-cold-left)",
    right: "fill-(--workshop-cold-right)",
    bottom: "fill-(--workshop-cold-bottom)",
    plate: "fill-(--workshop-cold-plate)",
  },
  // 選んだ地金は縁から焼け始める。数を読む上の面は、熱する前のままにする。
  hot: {
    top: "fill-(--workshop-hot-top)",
    left: "fill-(--workshop-hot-left)",
    right: "fill-(--workshop-hot-right)",
    bottom: "fill-(--workshop-hot-bottom)",
    plate: "fill-(--workshop-silver-plate)",
  },
  molten: {
    top: "fill-(--workshop-molten-top)",
    left: "fill-(--workshop-molten-left)",
    right: "fill-(--workshop-molten-right)",
    bottom: "fill-(--workshop-molten-bottom)",
    plate: "fill-(--workshop-molten-plate)",
  },
  gold: {
    top: "fill-(--workshop-gold-top)",
    left: "fill-(--workshop-gold-left)",
    right: "fill-(--workshop-gold-right)",
    bottom: "fill-(--workshop-gold-bottom)",
    plate: "fill-(--workshop-gold-plate)",
  },
} as const satisfies Record<MetalBarTone, Record<string, string>>;

/** 上から見た、鋳た金属の塊。左上から光が当たる斜面と、数を刻む平らな上の面で描く。 */
export function MetalBarShape({
  size: { width, height },
  tone,
}: MetalBarShapeProps) {
  const fills = toneFills[tone];
  const bevel = BEVEL;
  const right = width - bevel;
  const bottom = height - bevel;
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} ${height}`}
      className="absolute inset-0 size-full overflow-hidden rounded-[1.6cqw]"
    >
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
      <rect
        className={fills.plate}
        x={bevel}
        y={bevel}
        width={width - bevel * 2}
        height={height - bevel * 2}
        rx={CORNER_RADIUS / 2}
      />
      {/* 鋳肌の照り。数の読みやすさを変えないよう、字の無い左上の角だけに薄く入れる。 */}
      <path
        className="fill-white/20"
        d={`M${bevel} ${bevel}H${width * 0.42}L${bevel} ${height * 0.5}Z`}
      />
    </svg>
  );
}
