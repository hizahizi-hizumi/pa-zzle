import { memo, useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import type { TangramPolygon } from "@/games/tangram/puzzle/geometry";
import {
  type BoardLayout,
  createOutlinePath,
} from "@/games/tangram/ui/board/board-geometry";

type TangramSilhouetteProps = {
  outline: TangramPolygon;
  layout: BoardLayout;
};

/** ピースの入る所なので、影の形に沿ってへこませる。 */
function TangramSilhouetteArt({ outline, layout }: TangramSilhouetteProps) {
  const filterId = `tangram-silhouette-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      aria-hidden="true"
      data-silhouette=""
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <PlayRecessFilter id={filterId} depth="deep" unitsPerPixel={1} />
      <path
        d={createOutlinePath(layout, outline)}
        filter={`url(#${filterId})`}
        className="fill-play-recess"
      />
    </svg>
  );
}

export const TangramSilhouette = memo(TangramSilhouetteArt);
