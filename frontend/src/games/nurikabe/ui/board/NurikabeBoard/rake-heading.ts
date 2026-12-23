export type RakeHeading = "right" | "left" | "down" | "up";

export function findRakeHeading(
  width: number,
  fromCell: number,
  toCell: number,
): RakeHeading {
  const isSameRow = Math.floor(fromCell / width) === Math.floor(toCell / width);
  if (isSameRow && toCell === fromCell - 1) return "left";
  if (toCell === fromCell + width) return "down";
  if (toCell === fromCell - width) return "up";
  return "right";
}
