import type { IceFloorMazeDirection } from "@/games/ice-floor-maze/puzzle/rules";

export type IceFloorMazeCellCue = {
  cellIndex: number;
  recallId: number | null;
  swipe: { cellIndex: number; direction: IceFloorMazeDirection } | null;
};
