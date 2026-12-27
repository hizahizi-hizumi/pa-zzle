import type { Ref } from "react";

import { iceFloorMazeGoalRing } from "@/games/ice-floor-maze/ui/board/IceFloorMazeGoalMark";
import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

type IceFloorMazeGoalBurstProps = {
  ref: Ref<SVGCircleElement>;
};

export function IceFloorMazeGoalBurst({ ref }: IceFloorMazeGoalBurstProps) {
  return (
    <circle
      ref={ref}
      r={iceFloorMazeGoalRing.radius}
      strokeWidth={iceFloorMazeGoalRing.width}
      opacity={0}
      fill="none"
      stroke={iceFloorMazeTone.goal}
      style={{ transformBox: "fill-box", transformOrigin: "center" }}
    />
  );
}
