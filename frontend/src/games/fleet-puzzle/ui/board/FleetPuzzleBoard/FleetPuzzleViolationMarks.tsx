import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import {
  getLengthSpan,
  getTouchingPoint,
} from "@/games/fleet-puzzle/ui/board/board-geometry";
import { violationAppearClassName } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/violation-appear";

type FleetPuzzleViolationMarksProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "touchingPairs" | "overlongRuns">;
};

const SPAN_TICK = 0.12;
const SPAN_LINE_WIDTH = 0.07;
const SPAN_HALO_WIDTH = 0.05;

/** くっついた船には触れ合う点に✕を、長すぎる船には続いたマスの数を添えた寸法の線を付ける。 */
export function FleetPuzzleViolationMarks({
  view: { size, touchingPairs, overlongRuns },
}: FleetPuzzleViolationMarksProps) {
  const touchingPoints = new Map(
    touchingPairs
      .map((pair) => getTouchingPoint(size, pair))
      .map((point) => [`${point.x},${point.y}`, point]),
  );
  return (
    <g strokeLinecap="round">
      {overlongRuns.map(function renderSpan(run) {
        const { from, to, label, vertical } = getLengthSpan(size, run, [
          ...touchingPoints.values(),
        ]);
        const tick = vertical
          ? `m${-SPAN_TICK} 0h${SPAN_TICK * 2}`
          : `m0 ${-SPAN_TICK}v${SPAN_TICK * 2}`;
        const path = `M${from.x} ${from.y}L${to.x} ${to.y}M${from.x} ${from.y}${tick}M${to.x} ${to.y}${tick}`;
        return (
          <g
            // 右や下へ長くなっても出直さないよう、左端か上端のマスと向きで見分ける。左や上へ長くなると出直す。
            key={`${run[0]}:${vertical}`}
            data-violation-mark="overlong"
            className={violationAppearClassName}
          >
            {/* 赤は海と明るさがほとんど変わらないので、白い縁で見分けさせる。 */}
            <path
              d={path}
              className="fill-none stroke-(--sea-alert-ink)"
              strokeWidth={SPAN_LINE_WIDTH + SPAN_HALO_WIDTH * 2}
            />
            <path
              d={path}
              className="fill-none stroke-(--sea-alert)"
              strokeWidth={SPAN_LINE_WIDTH}
            />
            <g transform={`translate(${label.x} ${label.y})`}>
              <circle
                r={0.23 + SPAN_HALO_WIDTH}
                className="fill-(--sea-alert-ink)"
              />
              <circle r={0.23} className="fill-(--sea-alert)" />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={0.34}
                className="fill-(--sea-alert-ink) font-bold"
              >
                {run.length}
              </text>
            </g>
          </g>
        );
      })}
      {[...touchingPoints].map(([key, { x, y }]) => (
        <g
          key={key}
          data-violation-mark="touching"
          transform={`translate(${x} ${y})`}
        >
          <g className={violationAppearClassName}>
            <circle r={0.21} className="fill-(--sea-alert-ink)" />
            <path
              d="M-.09 -.09L.09 .09M.09 -.09L-.09 .09"
              className="stroke-(--sea-alert)"
              strokeWidth={0.09}
            />
          </g>
        </g>
      ))}
    </g>
  );
}
