import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

const GOAL_RING_RADIUS = 0.4;
const GOAL_RING_WIDTH = 0.05;
const GOAL_DOT_RADIUS = 0.1;

export function IceFloorMazeGoalMark() {
  return (
    <g data-goal="">
      <circle
        r={GOAL_RING_RADIUS}
        fill="none"
        stroke={iceFloorMazeTone.piece}
        strokeWidth={GOAL_RING_WIDTH}
      />
      <circle r={GOAL_DOT_RADIUS} fill={iceFloorMazeTone.piece} />
    </g>
  );
}
