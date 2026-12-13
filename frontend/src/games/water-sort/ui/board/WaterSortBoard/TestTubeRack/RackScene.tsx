import { WATER_SORT_RACK_OVERHANG_RATIO } from "@/games/water-sort/ui/board/rack-extent";
import { TUBE_OUTER } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";
import type { RackLayout } from "@/games/water-sort/ui/board/WaterSortBoard/TestTubeRack/rack-layout";
import { labSceneColorClassName } from "@/games/water-sort/ui/lab-scene-colors";
import { cn } from "@/lib/utils";

type RackSceneProps = {
  layout: RackLayout;
};

const BASE_SINK_RATIO = 0.03;
const BASE_THICKNESS_RATIO = 0.05;
const MIN_BASE_THICKNESS_PX = 4;
const RAIL_TOP_RATIO = 0.17;
const RAIL_THICKNESS_RATIO = 0.045;
const POST_TOP_RATIO = 0.12;
const BENCH_EDGE_RATIO = 0.08;
const MIN_BENCH_EDGE_PX = 10;
/** 盤面の外の左右と下へ、画面の端を越えて描く広さ（入れ物の大きさに対する倍数）。 */
const SCENE_SPREAD = 3;

export function RackScene({ layout }: RackSceneProps) {
  const { tubeWidth: w, tubeHeight: h, rows } = layout;
  const firstRow = rows[0];
  const lastRow = rows[rows.length - 1];
  if (!firstRow || !lastRow) {
    return null;
  }

  const overhang = w * WATER_SORT_RACK_OVERHANG_RATIO;
  const rackLeft = layout.left - overhang;
  const rackRight = layout.right + overhang;
  const innerWidth = rackRight - rackLeft - overhang * 2;
  const baseThickness = Math.max(
    MIN_BASE_THICKNESS_PX,
    h * BASE_THICKNESS_RATIO,
  );
  function getBaseTop(rowTop: number): number {
    return rowTop + h * (TUBE_OUTER.bottom / 100 - BASE_SINK_RATIO);
  }
  const benchTop = getBaseTop(lastRow.top) + baseThickness;
  const benchEdge = Math.max(MIN_BENCH_EDGE_PX, h * BENCH_EDGE_RATIO);
  const cabinetTop = benchTop + benchEdge;
  const postTop = firstRow.top + h * POST_TOP_RATIO;
  const postRadius = Math.min(overhang / 2, 4);
  const sceneLeft = -layout.width * (SCENE_SPREAD - 1) * 0.5;
  const sceneWidth = layout.width * SCENE_SPREAD;
  const sceneHeight = layout.height * SCENE_SPREAD;

  return (
    <svg
      width={layout.width}
      height={layout.height}
      className={cn(
        "absolute top-0 left-0 overflow-visible",
        labSceneColorClassName,
      )}
      aria-hidden="true"
    >
      { }
      <rect
        x={sceneLeft}
        y={cabinetTop}
        width={sceneWidth}
        height={sceneHeight}
        className="fill-(--lab-cabinet)"
      />
      { }
      {[rackLeft, rackRight - overhang].map((x) => (
        <rect
          key={x}
          x={x}
          y={postTop}
          width={overhang}
          height={cabinetTop - postTop}
          rx={postRadius}
          className="fill-(--lab-wood-deep)"
        />
      ))}
      { }
      <rect
        x={sceneLeft}
        y={benchTop}
        width={sceneWidth}
        height={benchEdge}
        className="fill-(--lab-bench)"
      />
      {rows.map((row) => (
        <g key={row.top} className="fill-(--lab-wood)">
          { }
          <rect
            x={rackLeft + overhang}
            y={row.top + h * RAIL_TOP_RATIO}
            width={innerWidth}
            height={h * RAIL_THICKNESS_RATIO}
          />
          { }
          <rect
            x={rackLeft + overhang}
            y={getBaseTop(row.top)}
            width={innerWidth}
            height={baseThickness}
          />
        </g>
      ))}
    </svg>
  );
}
