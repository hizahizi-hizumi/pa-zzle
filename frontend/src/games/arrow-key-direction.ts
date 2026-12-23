export type ArrowKeyDirection = "up" | "right" | "down" | "left";

const directionByArrowKey: Readonly<Record<string, ArrowKeyDirection>> = {
  ArrowUp: "up",
  ArrowRight: "right",
  ArrowDown: "down",
  ArrowLeft: "left",
};

export function findArrowKeyDirection(key: string): ArrowKeyDirection | null {
  return directionByArrowKey[key] ?? null;
}
