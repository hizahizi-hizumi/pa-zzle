import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

/** 駒が止まっても印が見えるよう、枠を駒より外に出す。 */
const GOAL_BAY = 0.74;
const GOAL_BAY_ARM = 0.2;
const GOAL_BAY_WIDTH = 0.085;
const GOAL_DOT_RADIUS = 0.07;

export function IceFloorMazeGoalMark() {
  const half = GOAL_BAY / 2;
  const arm = GOAL_BAY_ARM;
  return (
    <g data-goal="">
      <path
        d={[
          `M${-half} ${-half + arm}V${-half}H${-half + arm}`,
          `M${half - arm} ${-half}H${half}V${-half + arm}`,
          `M${half} ${half - arm}V${half}H${half - arm}`,
          `M${-half + arm} ${half}H${-half}V${half - arm}`,
        ].join("")}
        fill="none"
        stroke={iceFloorMazeTone.goal}
        strokeWidth={GOAL_BAY_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle r={GOAL_DOT_RADIUS} fill={iceFloorMazeTone.goal} />
    </g>
  );
}
