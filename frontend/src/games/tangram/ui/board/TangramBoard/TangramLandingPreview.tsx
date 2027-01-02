import type {
  TangramPoint,
  TangramPolygon,
} from "@/games/tangram/puzzle/geometry";
import {
  type BoardLayout,
  createPieceFacePath,
  getPlacedCenter,
} from "@/games/tangram/ui/board/board-geometry";

export const landingPreviewColor =
  "color-mix(in oklab, var(--play-recess) 55%, var(--play-line-color))";

type TangramLandingPreviewProps = {
  layout: BoardLayout;
  shape: TangramPolygon;
  landing: TangramPoint;
};

/** 今離したら、運んでいるピースを置く所。 */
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
      <path
        d={createPieceFacePath(layout, shape)}
        style={{ fill: landingPreviewColor }}
      />
    </svg>
  );
}
