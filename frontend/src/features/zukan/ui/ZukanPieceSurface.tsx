import type { SVGProps } from "react";
import {
  listZukanPieceLayers,
  type ZukanPieceLayer,
} from "@/features/zukan/ui/zukan-piece-material";

type ZukanPieceSurfaceProps = {
  path: string;
  clipId: string;
  lightId: string;
};

function paintLayer(
  layer: ZukanPieceLayer,
  lightId: string,
): SVGProps<SVGPathElement> {
  switch (layer.kind) {
    case "face":
      return { fill: "currentColor" };
    case "light":
      return { fill: `url(#${lightId})` };
    case "bevel-light":
      return { fill: "#fff", fillOpacity: layer.opacity, fillRule: "evenodd" };
    case "bevel-shade":
      return { fill: "#000", fillOpacity: layer.opacity, fillRule: "evenodd" };
  }
}

export function ZukanPieceSurface({
  path,
  clipId,
  lightId,
}: ZukanPieceSurfaceProps) {
  return (
    <g clipPath={`url(#${clipId})`}>
      {listZukanPieceLayers(path).map((layer) => (
        <path key={layer.kind} d={layer.d} {...paintLayer(layer, lightId)} />
      ))}
    </g>
  );
}
