import type { ReactNode } from "react";

import { slidePuzzleToneClassNames } from "@/games/slide-puzzle/ui/slide-puzzle-tone";
import { cn } from "@/lib/utils";

type SlidePuzzleGroundShape = "screen" | "board-frame" | "figure-frame";

type SlidePuzzleGroundProps = {
  shape?: SlidePuzzleGroundShape;
  children?: ReactNode;
};

const shapeClassNames = {
  screen: "size-full",
  "board-frame": "w-fit shrink-0 rounded-xl p-2",
  "figure-frame": "w-fit shrink-0 rounded-lg p-1.5",
} as const satisfies Record<SlidePuzzleGroundShape, string>;

export function SlidePuzzleGround({
  shape = "screen",
  children,
}: SlidePuzzleGroundProps) {
  return (
    <div
      className={cn(slidePuzzleToneClassNames.ground, shapeClassNames[shape])}
    >
      {children}
    </div>
  );
}
