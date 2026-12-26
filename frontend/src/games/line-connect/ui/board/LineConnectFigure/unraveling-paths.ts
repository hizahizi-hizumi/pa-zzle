import type { LineConnectCut } from "@/games/line-connect/puzzle/drawing-notice";

/** 切れて残った2マス以上の続きを、丸の側から切れた所へ向けて返す。両側が切れた続きは、道筋の向きのまま返す。 */
export function listLineConnectUnravelingPaths({
  route,
  brokenCells,
}: Pick<LineConnectCut, "route" | "brokenCells">): number[][] {
  const paths: number[][] = [[]];
  for (const cell of route) {
    if (brokenCells.includes(cell)) {
      paths.push([]);
    } else {
      paths.at(-1)?.push(cell);
    }
  }
  return paths
    .map((path, index) =>
      index > 0 && index === paths.length - 1 ? path.toReversed() : path,
    )
    .filter((path) => path.length > 1);
}
