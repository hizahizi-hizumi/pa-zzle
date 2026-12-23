import type { LineConnectDirection } from "@/games/line-connect/puzzle/board";

const directionByArrowKey: Readonly<Record<string, LineConnectDirection>> = {
  ArrowUp: "up",
  ArrowRight: "right",
  ArrowDown: "down",
  ArrowLeft: "left",
};

export function findArrowKeyDirection(
  key: string,
): LineConnectDirection | null {
  return directionByArrowKey[key] ?? null;
}
