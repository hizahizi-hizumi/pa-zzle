import type { CSSProperties } from "react";

import type { TrialWorld } from "@/games/pearl-loop/ui/trial/trial-world";

type TrialGroundProps = { world: TrialWorld };

export function TrialGround({ world }: TrialGroundProps) {
  return (
    <div
      aria-hidden="true"
      className="relative size-full"
      style={
        {
          backgroundColor: world.colors.ground,
          "--browser-bottom-paint": world.groundBottom,
        } as CSSProperties
      }
    >
      {world.renderOrnament?.()}
    </div>
  );
}
