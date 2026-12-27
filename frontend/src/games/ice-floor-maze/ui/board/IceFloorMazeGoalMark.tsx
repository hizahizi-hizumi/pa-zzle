import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

/** 駒が止まるとちょうど中に収まる輪。 */
export const iceFloorMazeGoalRing = { radius: 0.4, width: 0.05 } as const;

const GOAL_DOT_RADIUS = 0.1;

export function IceFloorMazeGoalMark() {
  return (
    <g data-goal="">
      <circle
        r={iceFloorMazeGoalRing.radius}
        fill="none"
        stroke={iceFloorMazeTone.goal}
        strokeWidth={iceFloorMazeGoalRing.width}
      />
      <circle r={GOAL_DOT_RADIUS} fill={iceFloorMazeTone.goal} />
    </g>
  );
}
