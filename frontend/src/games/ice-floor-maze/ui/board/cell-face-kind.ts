import type { IceFloorMazeStateCell } from "@/games/ice-floor-maze/puzzle/state";

export type IceFloorMazeCellFaceKind =
  | Exclude<IceFloorMazeStateCell, "ice" | "outside" | "rock">
  | "rubble"
  | "sliding-block";
