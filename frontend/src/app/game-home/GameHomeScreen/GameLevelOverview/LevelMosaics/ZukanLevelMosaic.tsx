import { memo, useMemo } from "react";

import { listZukanLevelMosaicPaths } from "@/app/game-home/GameHomeScreen/zukan-level-mosaic";
import {
  getZukanProblemStatusColorClassName,
  zukanProblemStatusOrder,
} from "@/features/zukan/ui/zukan-problem-status-appearance";
import type { ZukanProblemStatus } from "@/features/zukan/zukan-collection";

type ZukanLevelMosaicProps = {
  shownStatuses: readonly ZukanProblemStatus[];
  columnCount: number;
};

function ZukanLevelMosaicContent({
  shownStatuses,
  columnCount,
}: ZukanLevelMosaicProps) {
  const rowCount = Math.max(1, Math.ceil(shownStatuses.length / columnCount));
  const paths = useMemo(
    () => listZukanLevelMosaicPaths(shownStatuses, columnCount),
    [shownStatuses, columnCount],
  );

  return (
    <svg
      aria-hidden="true"
      data-level-mosaic=""
      viewBox={`0 0 ${columnCount} ${rowCount}`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      style={{ aspectRatio: `${columnCount} / ${rowCount}` }}
      className="block w-full outline-1 outline-border"
    >
      {zukanProblemStatusOrder.map((status) => {
        const path = paths.get(status);
        return path === undefined ? null : (
          <path
            key={status}
            data-status={status}
            d={path}
            fill="currentColor"
            className={getZukanProblemStatusColorClassName(status)}
          />
        );
      })}
    </svg>
  );
}

export const ZukanLevelMosaic = memo(ZukanLevelMosaicContent);
