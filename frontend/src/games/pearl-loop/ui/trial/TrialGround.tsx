import type { CSSProperties } from "react";

import { PaintedCanvas } from "@/games/pearl-loop/ui/trial/PaintedCanvas";
import type { TrialWorld } from "@/games/pearl-loop/ui/trial/trial-world";

type TrialGroundProps = { world: TrialWorld };

export function TrialGround({ world }: TrialGroundProps) {
  return (
    <div
      className="size-full"
      style={
        {
          backgroundColor: world.groundTop,
          "--browser-bottom-paint": world.groundBottom,
        } as CSSProperties
      }
    >
      <PaintedCanvas paint={world.paintGround} />
    </div>
  );
}
