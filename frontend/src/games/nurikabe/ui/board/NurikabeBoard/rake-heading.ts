export type RakeHeading = "right" | "left" | "down" | "up";

/** 直前に塗ったマスの隣へ進んだときは、その向きに引く。離れたマスから塗り始めたときは、左から右へ引く。 */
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
