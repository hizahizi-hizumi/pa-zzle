import type { FenceLayer } from "@/games/loop-puzzle/ui/board/fence-geometry";

type FenceBoardShapeProps = {
  path: string;
  layer: FenceLayer;
};

const layerClassNames = {
  outline: "fill-play-line",
  face: "fill-(--pasture-fence)",
  seam: "fill-none stroke-(--pasture-fence-seam)",
} as const satisfies Record<FenceLayer, string>;

/** 継ぎ目の線の太さは、置いた `<g>` から受け継ぐ。 */
export function FenceBoardShape({ path, layer }: FenceBoardShapeProps) {
  return <path d={path} className={layerClassNames[layer]} />;
}
