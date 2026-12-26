import type { Ref } from "react";

import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

export const iceFloorMazeGoalRing = { radius: 0.4, width: 0.08 } as const;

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
      stroke={iceFloorMazeTone.piece}
      style={{ transformBox: "fill-box", transformOrigin: "center" }}
    />
  );
}
