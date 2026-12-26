import type { TentsLand, TentsLandCorners } from "@/games/tents/ui/board/land";

/** ほかの地面へ突き出た角の丸み。マスの一辺を1とする。 */
const LAND_CORNER_RADIUS = 0.24;

type CornerDirection = {
  name: keyof TentsLandCorners;
  toX: -1 | 1;
  toY: -1 | 1;
};

/** 左上から時計回り。 */
const cornerDirections: readonly CornerDirection[] = [
  { name: "topLeft", toX: -1, toY: -1 },
  { name: "topRight", toX: 1, toY: -1 },
  { name: "bottomRight", toX: 1, toY: 1 },
  { name: "bottomLeft", toX: -1, toY: 1 },
];

/** 空き地をマスごとの箱に分けると、隣との境目に野原が透けるので、盤面の空き地を1本のパスにまとめる。 */
export function createTentsSoilPath(
  size: number,
  lands: readonly TentsLand[],
): string {
  return lands
    .map(function drawCell({ kind, roundedCorners }, cellIndex) {
      const left = cellIndex % size;
      const top = Math.floor(cellIndex / size);
      const corners = cornerDirections.map(({ name, toX, toY }) => ({
        protrudes: roundedCorners[name],
        x: toX === 1 ? left + 1 : left,
        y: toY === 1 ? top + 1 : top,
        toX,
        toY,
      }));

      if (kind === "meadow") {
        // 野原の角を丸めて欠けた所を、空き地で埋める。
        return corners
          .filter(({ protrudes }) => protrudes)
          .map(({ x, y, toX, toY }) => {
            const radius = LAND_CORNER_RADIUS;
            return `M${x} ${y}v${-toY * radius}A${radius} ${radius} 0 0 ${toX === toY ? 1 : 0} ${x - toX * radius} ${y}z`;
          })
          .join("");
      }

      const outline = corners.map(({ protrudes, x, y, toX, toY }) => {
        if (!protrudes) {
          return `${x} ${y}`;
        }
        const radius = LAND_CORNER_RADIUS;
        const besideRow = `${x - toX * radius} ${y}`;
        const besideColumn = `${x} ${y - toY * radius}`;
        // 時計回りにたどるので、左上と右下の角には、縦の辺から入る。
        const [from, to] =
          toX === toY ? [besideColumn, besideRow] : [besideRow, besideColumn];
        return `${from}A${radius} ${radius} 0 0 1 ${to}`;
      });
      return `M${outline.join("L")}z`;
    })
    .join("");
}
