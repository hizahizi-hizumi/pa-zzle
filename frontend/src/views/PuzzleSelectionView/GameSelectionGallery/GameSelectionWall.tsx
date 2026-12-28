import type { CSSProperties } from "react";

type GameSelectionWallProps = { lineColor: string };

export function GameSelectionWall({ lineColor }: GameSelectionWallProps) {
  return (
    <div
      aria-hidden="true"
      data-browser-surface="self"
      data-browser-surface-varies={lineColor}
      className="game-selection__wall"
      style={{ "--game-color": lineColor } as CSSProperties}
    />
  );
}
