import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import {
  getLengthSpan,
  getTouchingPoint,
} from "@/games/fleet-puzzle/ui/board/board-geometry";

type FleetPuzzleViolationMarksProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "touchingPairs" | "overlongRuns">;
};

const SPAN_TICK = 0.12;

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
      {[...touchingPoints].map(([key, { x, y }]) => (
        <g
          key={key}
          data-violation-mark="touching"
          transform={`translate(${x} ${y})`}
        >
          <circle r={0.21} className="fill-(--sea-alert-ink)" />
          <path
            d="M-.09 -.09L.09 .09M.09 -.09L-.09 .09"
            className="stroke-(--sea-alert)"
            strokeWidth={0.09}
          />
        </g>
      ))}
      {overlongRuns.map(function renderSpan(run) {
        const { from, to, vertical } = getLengthSpan(size, run);
        const tick = vertical
          ? `m${-SPAN_TICK} 0h${SPAN_TICK * 2}`
          : `m0 ${-SPAN_TICK}v${SPAN_TICK * 2}`;
        return (
          <g key={run.join(",")} data-violation-mark="overlong">
            <path
              d={`M${from.x} ${from.y}L${to.x} ${to.y}M${from.x} ${from.y}${tick}M${to.x} ${to.y}${tick}`}
              className="fill-none stroke-(--sea-alert)"
              strokeWidth={0.07}
            />
            <g
              transform={`translate(${(from.x + to.x) / 2} ${(from.y + to.y) / 2})`}
            >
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
    </g>
  );
}
