/** 1マスを 100×100 とした座標。ビルも影も自分のマスの中だけに描き、ほかのマスを隠さない。 */
export const LOT_UNITS = 100;

export type BuildingGeometry = {
  /** 真上から見た屋上。`start` は左端と上端の両方の位置。 */
  roof: { start: number; side: number; center: number };
  /** 屋上の下から右下へ伸びる影の `d`。 */
  shadow: string;
  label: { x: number; baseline: number; fontSize: number };
};

const ROOF_START = 6;
const ROOF_SIDE = 52;
const ROOF_CENTER = ROOF_START + ROOF_SIDE / 2;
const LABEL_FONT_SIZE = 40;

/** ビルの下の段・上の段・塔の太さと、それぞれの影が右下へ伸びる長さ。 */
const LOWEST_REACH = 6;
const LOWER_TIER_REACH = 7;
const UPPER_TIER_SIDE = 30;
const UPPER_TIER_SHORTEST_REACH = 18;
const UPPER_TIER_LONGEST_REACH = 43;
const SPIRE_SIDE = 7;
const SPIRE_REACH = 62;

/**
 * 数字の上端から下端までの高さの半分が、文字の大きさに占める割合。
 * `dominant-baseline` は字の余白を含めた箱の中心に合わせ、字そのものは上へ寄るので、数字の下端の位置で合わせる。
 */
const HALF_DIGIT_HEIGHT_RATIO = 0.36;

/** 数字の真ん中を `centerY` に置くときの、数字の下端の位置。 */
function getDigitBaseline(centerY: number, fontSize: number): number {
  return centerY + fontSize * HALF_DIGIT_HEIGHT_RATIO;
}

/** いちばん低いビルを 0、いちばん高いビルを 1 とする高さの割合。 */
export function getBuildingTallness(size: number, height: number): number {
  return size === 1 ? 1 : (height - 1) / (size - 1);
}

/** 屋上の真ん中にある一辺 `side` の四角を、右下へ `reach` だけ動かしたときに通る所。 */
function getSweptSquarePath(side: number, reach: number): string {
  const start = ROOF_CENTER - side / 2;
  return `M${start} ${start}h${side}l${reach} ${reach}v${side}h${-side}l${-reach} ${-reach}z`;
}

/** 高いほど長く、段のあるビルの形に落ちる影。いちばん高いビルだけ、影の先に塔を付ける。 */
function getShadowPath(size: number, height: number): string {
  if (height === 1) {
    return getSweptSquarePath(ROOF_SIDE, LOWEST_REACH);
  }
  const upperTierReach =
    UPPER_TIER_SHORTEST_REACH +
    (UPPER_TIER_LONGEST_REACH - UPPER_TIER_SHORTEST_REACH) *
      getBuildingTallness(size, height);
  return [
    getSweptSquarePath(ROOF_SIDE, LOWER_TIER_REACH),
    getSweptSquarePath(UPPER_TIER_SIDE, upperTierReach),
    height === size ? getSweptSquarePath(SPIRE_SIDE, SPIRE_REACH) : "",
  ].join("");
}

export function getBuildingGeometry(
  size: number,
  height: number,
): BuildingGeometry {
  return {
    roof: { start: ROOF_START, side: ROOF_SIDE, center: ROOF_CENTER },
    shadow: getShadowPath(size, height),
    label: {
      x: ROOF_CENTER,
      baseline: getDigitBaseline(ROOF_CENTER, LABEL_FONT_SIZE),
      fontSize: LABEL_FONT_SIZE,
    },
  };
}

type MemoLayout = { columnCount: number; rowCount: number; fontSize: number };

function getMemoLayout(size: number): MemoLayout {
  if (size <= 4) {
    return { columnCount: 2, rowCount: 2, fontSize: 36 };
  }
  return size <= 6
    ? { columnCount: 3, rowCount: 2, fontSize: 32 }
    : { columnCount: 3, rowCount: 3, fontSize: 28 };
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
