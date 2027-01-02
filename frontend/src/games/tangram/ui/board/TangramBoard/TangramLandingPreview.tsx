import type {
  TangramPoint,
  TangramPolygon,
} from "@/games/tangram/puzzle/geometry";
import {
  type BoardLayout,
  createPieceFacePath,
  getPlacedCenter,
} from "@/games/tangram/ui/board/board-geometry";

type TangramLandingPreviewProps = {
  layout: BoardLayout;
  shape: TangramPolygon;
  landing: TangramPoint;
};

/** 今離したら、運んでいるピースを置く所。置いた後と同じ色で見せ、半ば透けた運んでいるピースの下でも形が読めるようにする。 */
export function TangramLandingPreview({
  layout,
  shape,
  landing,
}: TangramLandingPreviewProps) {
  const { x, y } = getPlacedCenter(layout, shape, landing);
  return (
    <svg
      aria-hidden="true"
      data-landing-preview=""
      className="pointer-events-none absolute size-px overflow-visible"
      style={{ left: x, top: y }}
    >
      <path d={createPieceFacePath(layout, shape)} className="fill-play-own" />
    </svg>
  );
}
