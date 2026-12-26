/** 1マスを 100×100 とした座標。ビルと影は自分のマスの中だけに描き、ほかのマスを隠さない。 */
export const LOT_UNITS = 100;

/** 決めた長さの基準にする、街の1辺の px。 */
const CITY_WIDTH = 293;

/** 街の1辺が `CITY_WIDTH` のときの px を、`LOT_UNITS` の座標での長さに変える。 */
export function toLotUnits(size: number, px: number): number {
  return (px * size * LOT_UNITS) / CITY_WIDTH;
}

export type Point = readonly [x: number, y: number];

export type WallGeometry = { y: number; height: number };

export type FloorGeometry = WallGeometry & {
  /** 地面からこの階の上端までの壁。 */
  risenWall: WallGeometry;
  risenSideWall: readonly Point[];
};

export type BuildingGeometry = {
  tallness: number;
  left: number;
  width: number;
  wall: WallGeometry;
  /** 下の階から並べる。 */
  floors: readonly FloorGeometry[];
  roof: readonly Point[];
  sideWall: readonly Point[];
  silhouette: readonly Point[];
  shadow: readonly Point[];
  label: { x: number; baseline: number; fontSize: number };
};

const GROUND_Y = 91;
const TALLEST_WALL_HEIGHT = 47;
/**
 * 数字の上端から下端までの高さの半分が、文字の大きさに占める割合。
 * `dominant-baseline` は字の余白を含めた箱の中心に合わせ、字そのものは上へ寄るので、数字の下端の位置で合わせる。
 */
const HALF_DIGIT_HEIGHT_RATIO = 0.36;

/** 屋上の奥の辺が、手前の辺から右へずれる幅。 */
const ROOF_SKEW = 9;

/** 数字の真ん中を `centerY` に置くときの、数字の下端の位置。 */
function getDigitBaseline(centerY: number, fontSize: number): number {
  return centerY + fontSize * HALF_DIGIT_HEIGHT_RATIO;
}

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
  const width = interpolate(56, 66, tallness);
  const roofDepth = interpolate(29, 35, tallness);
  const shadowLength = interpolate(3, 5.5, tallness);
  const left = (LOT_UNITS - width - ROOF_SKEW - shadowLength) / 2;
  const right = left + width;
  const backRight = right + ROOF_SKEW;
  const wallTop = GROUND_Y - wallHeight;
  const roofBack = wallTop - roofDepth;
  const groundBack = GROUND_Y - roofDepth;
  const labelFontSize = interpolate(33, 41, tallness);
  const wall = { y: wallTop, height: wallHeight };

  function getSideWall({ y, height: sideHeight }: WallGeometry): Point[] {
    return [
      [right, y],
      [backRight, y - roofDepth],
      [backRight, y + sideHeight - roofDepth],
      [right, y + sideHeight],
    ];
  }

  return {
    tallness,
    left,
    width,
    wall,
    floors: Array.from({ length: height }, (_, floor) => {
      const y = GROUND_Y - floorHeight * (floor + 1);
      const risenWall = { y, height: GROUND_Y - y };
      return {
        y,
        height: floorHeight,
        risenWall,
        risenSideWall: getSideWall(risenWall),
      };
    }),
    roof: [
      [left, wallTop],
      [left + ROOF_SKEW, roofBack],
      [backRight, roofBack],
      [right, wallTop],
    ],
    sideWall: getSideWall(wall),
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
      baseline: getDigitBaseline(wallTop - roofDepth / 2, labelFontSize),
      fontSize: labelFontSize,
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

/** 空き地の縁から少し離した内側。 */
const MEMO_INSET = 9;

/** 数字を読まなくても位置で分かるよう、高さごとに書く所を決めておく。 */
export function getMemoPlace(
  size: number,
  height: number,
): { x: number; baseline: number; fontSize: number } {
  const { columnCount, rowCount, fontSize } = getMemoLayout(size);
  const extent = LOT_UNITS - MEMO_INSET * 2;
  const order = height - 1;
  return {
    x: MEMO_INSET + (extent / columnCount) * ((order % columnCount) + 0.5),
    baseline: getDigitBaseline(
      MEMO_INSET +
        (extent / rowCount) * (Math.floor(order / columnCount) + 0.5),
      fontSize,
    ),
    fontSize,
  };
}
