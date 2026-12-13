import type { IceFloorMazeDirection } from "@/games/ice-floor-maze/puzzle/rules";

const directionByArrowKey: Readonly<Record<string, IceFloorMazeDirection>> = {
  ArrowUp: "up",
  ArrowRight: "right",
  ArrowDown: "down",
  ArrowLeft: "left",
};

export function findArrowKeyDirection(
  key: string,
): IceFloorMazeDirection | null {
  return directionByArrowKey[key] ?? null;
}
