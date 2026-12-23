/** 1マスを 100×100 とした座標。ビルは自分のマスの中だけに描き、奥のマスを隠さない。 */
export const LOT_UNITS = 100;

export type Point = readonly [x: number, y: number];

export type FloorGeometry = { y: number; height: number };

export type BuildingGeometry = {
  tallness: number;
  left: number;
  width: number;
  wall: FloorGeometry;
  /** 下の階から並べる。 */
  floors: readonly FloorGeometry[];
  roof: readonly Point[];
  sideWall: readonly Point[];
  silhouette: readonly Point[];
  shadow: readonly Point[];
  label: { x: number; y: number; fontSize: number };
};

const GROUND_Y = 94;
const TALLEST_WALL_HEIGHT = 52;
/** 屋上の奥の辺が、手前の辺から右へずれる幅。 */
const ROOF_SKEW = 9;

function interpolate(low: number, tall: number, tallness: number): number {
  return low + (tall - low) * tallness;
}

/** いちばん低いビルを 0、いちばん高いビルを 1 とする高さの割合。 */
export function getBuildingTallness(size: number, height: number): number {
  return size === 1 ? 1 : (height - 1) / (size - 1);
}

/** 手前の壁を正面に、屋上と右の壁を斜めに見せる。高いほど、背丈のほかに幅と数字も大きくする。 */
export function getBuildingGeometry(
  size: number,
  height: number,
): BuildingGeometry {
  const tallness = getBuildingTallness(size, height);
  const floorHeight = TALLEST_WALL_HEIGHT / size;
  const wallHeight = floorHeight * height;
  const width = interpolate(52, 66, tallness);
  const roofDepth = interpolate(29, 36, tallness);
  const shadowLength = interpolate(6, 30, tallness);
  const left = (LOT_UNITS - width - ROOF_SKEW) / 2;
  const right = left + width;
  const backRight = right + ROOF_SKEW;
  const wallTop = GROUND_Y - wallHeight;
  const roofBack = wallTop - roofDepth;
  const groundBack = GROUND_Y - roofDepth;
  return {
    tallness,
    left,
    width,
    wall: { y: wallTop, height: wallHeight },
    floors: Array.from({ length: height }, (_, floor) => ({
      y: GROUND_Y - floorHeight * (floor + 1),
      height: floorHeight,
    })),
    roof: [
      [left, wallTop],
      [left + ROOF_SKEW, roofBack],
      [backRight, roofBack],
      [right, wallTop],
    ],
    sideWall: [
      [right, wallTop],
      [backRight, roofBack],
      [backRight, groundBack],
      [right, GROUND_Y],
    ],
    silhouette: [
      [left, GROUND_Y],
      [left, wallTop],
      [left + ROOF_SKEW, roofBack],
      [backRight, roofBack],
      [backRight, groundBack],
      [right, GROUND_Y],
    ],
    shadow: [
      [right, GROUND_Y],
      [backRight, groundBack],
      [backRight + shadowLength, groundBack],
      [right + shadowLength, GROUND_Y],
    ],
    label: {
      x: left + (width + ROOF_SKEW) / 2,
      y: wallTop - roofDepth / 2,
      fontSize: interpolate(33, 41, tallness),
    },
  };
}

export function formatPoints(points: readonly Point[]): string {
  return points.map(([x, y]) => `${x},${y}`).join(" ");
}

type MemoLayout = { columnCount: number; rowCount: number; fontSize: number };

function getMemoLayout(size: number): MemoLayout {
  if (size <= 4) {
    return { columnCount: 2, rowCount: 2, fontSize: 42 };
  }
  return size <= 6
    ? { columnCount: 3, rowCount: 2, fontSize: 36 }
    : { columnCount: 3, rowCount: 3, fontSize: 31 };
}

const MEMO_INSET = 6;

/** 数字を読まなくても位置で分かるよう、高さごとに書く所を決めておく。 */
export function getMemoPlace(
  size: number,
  height: number,
): { x: number; y: number; fontSize: number } {
  const { columnCount, rowCount, fontSize } = getMemoLayout(size);
  const extent = LOT_UNITS - MEMO_INSET * 2;
  const order = height - 1;
  return {
    x: MEMO_INSET + (extent / columnCount) * ((order % columnCount) + 0.5),
    y:
      MEMO_INSET +
      (extent / rowCount) * (Math.floor(order / columnCount) + 0.5),
    fontSize,
  };
}
