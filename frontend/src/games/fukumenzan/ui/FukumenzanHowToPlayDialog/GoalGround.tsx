import { type CSSProperties, type ReactNode, useRef } from "react";

import { FukumenzanGround } from "@/games/fukumenzan/ui/FukumenzanGround";
import { useEquationGrid } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/use-equation-grid";

type GoalGroundProps = {
  children: ReactNode;
};

/** 置き場所の幅いっぱい。盤面の幅の上限（`--how-to-play-goal-board-max`）は式のマスの大きさで守り、紙は狭めない。 */
const groundStyle = { width: "100cqw" } satisfies CSSProperties;

export function GoalGround({ children }: GoalGroundProps) {
  const groundRef = useRef<HTMLDivElement>(null);
  const grid = useEquationGrid(groundRef, null);

  return (
    <div
      ref={groundRef}
      className="relative isolate flex justify-center overflow-hidden rounded-lg p-2"
      style={groundStyle}
    >
      <div className="absolute inset-0 -z-10">
        <FukumenzanGround grid={grid} />
      </div>
      {children}
    </div>
  );
}
