import {
  METAL_BAR_BEVEL,
  type MetalBarSize,
} from "@/games/make-24/ui/board/MetalBarShape";

type MetalBarSheenProps = {
  size: MetalBarSize;
};

/** 鋳肌の照り。数の読みやすさを変えないよう、字の無い左上の角だけに薄く入れる。 */
export function MetalBarSheen({ size: { width, height } }: MetalBarSheenProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="absolute inset-0 size-full"
    >
      <path
        className="fill-white/20"
        d={`M${METAL_BAR_BEVEL} ${METAL_BAR_BEVEL}H${width * 0.42}L${METAL_BAR_BEVEL} ${height * 0.5}Z`}
      />
    </svg>
  );
}
