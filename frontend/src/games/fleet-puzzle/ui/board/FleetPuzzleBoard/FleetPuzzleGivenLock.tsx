import type { BoardPoint } from "@/games/fleet-puzzle/ui/board/board-geometry";

type FleetPuzzleGivenLockProps = {
  center: BoardPoint;
};

/** 最初から見えていて動かせないマスを押したときに、そのマスに浮かべる錠。 */
export function FleetPuzzleGivenLock({ center }: FleetPuzzleGivenLockProps) {
  return (
    <g transform={`translate(${center.x} ${center.y})`}>
      <g
        data-motion="given-lock"
        className="origin-center opacity-0 [transform-box:fill-box]"
      >
        <circle
          r={0.32}
          className="fill-(--sea-ink) stroke-(--sea-alert-ink)"
          strokeWidth={0.04}
        />
        <path
          d="M-.085 -.02V-.08A.085 .085 0 0 1 .085 -.08V-.02"
          className="fill-none stroke-(--sea-alert-ink)"
          strokeWidth={0.05}
        />
        <rect
          x={-0.135}
          y={-0.03}
          width={0.27}
          height={0.2}
          rx={0.035}
          className="fill-(--sea-alert-ink)"
        />
      </g>
    </g>
  );
}
