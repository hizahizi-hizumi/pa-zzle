import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type SlidePuzzleGroundShape = "screen" | "board-frame" | "figure-frame";

type SlidePuzzleGroundProps = {
  shape?: SlidePuzzleGroundShape;
  children?: ReactNode;
};

const shapeClassNames = {
  screen: "size-full",
  "board-frame": "w-fit shrink-0 rounded-[1.5rem] p-2",
  "figure-frame": "w-fit shrink-0 rounded-[calc(100%/14+0.375rem)] p-1.5",
} as const satisfies Record<SlidePuzzleGroundShape, string>;

export function SlidePuzzleGround({
  shape = "screen",
  children,
}: SlidePuzzleGroundProps) {
  return (
    <div
      className={cn("bg-[#e8e2d8] dark:bg-[#2b2722]", shapeClassNames[shape])}
    >
      {children}
    </div>
  );
}
