import type { CSSProperties } from "react";
import { cityColorStyle } from "@/games/skyscrapers/ui/city-colors";

const MAT_GRID_PX = 20;

/** 目盛りの入ったカッターマット。 */
export function SkyscrapersGround() {
  return (
    <div
      className="size-full bg-(--city-mat)"
      style={
        {
          ...cityColorStyle,
          backgroundImage: [
            "linear-gradient(var(--city-mat-line) 1px, transparent 1px)",
            "linear-gradient(90deg, var(--city-mat-line) 1px, transparent 1px)",
          ].join(", "),
          backgroundSize: `${MAT_GRID_PX}px ${MAT_GRID_PX}px`,
        } as CSSProperties
      }
    />
  );
}
