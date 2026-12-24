/**
 * 真上から見た船体の輪郭。端のマスの中心を原点に、マス幅を 1 とし、舳先を左に、艫を右に向ける。
 * 盤面のマスごとの絵・一覧の影絵・波の広がりは、どれもここの寸法から作る。
 */

/** 端のマスの中心から、舳先と艫の先まで。決まりに反した船の赤い縁が、マスの中に収まる長さにする。 */
export const HULL_REACH = 0.41;

/** 隣のマスの船体との間に細い筋が見えないよう、続く側をマスの縁からわずかにはみ出させる。 */
export const SEAM_REACH = 0.51;

/** 船体の白い縁の太さ。舳先は尖っているので、先では同じ太さに見えるよう長く取る。 */
const RIM = { side: 0.07, bow: 0.12 } as const;

type HullShape = {
  bowReach: number;
  sternReach: number;
  halfWidth: number;
  /** 端のマスの中心から見た、舳先の曲線が終わり、両わきがまっすぐになる所。 */
  bowShoulder: number;
  /** 端のマスの中心から見た、艫の丸みが始まる所。 */
  sternShoulder: number;
};

const warshipHull: HullShape = {
  bowReach: HULL_REACH,
  sternReach: HULL_REACH,
  halfWidth: 0.3,
  bowShoulder: 0.3,
  sternShoulder: 0.12,
};

/** 1マスの船。続く船の端と見分けられるよう、幅を少し細くする。 */
const gunboatHull: HullShape = {
  ...warshipHull,
  halfWidth: 0.27,
  bowShoulder: 0.06,
  sternShoulder: 0.14,
};

function getDeck(hull: HullShape): HullShape {
  return {
    ...hull,
    bowReach: hull.bowReach - RIM.bow,
    sternReach: hull.sternReach - RIM.side,
    halfWidth: hull.halfWidth - RIM.side,
  };
}

const warshipDeck = getDeck(warshipHull);

export const HULL_HALF_WIDTH = warshipHull.halfWidth;
export const DECK_HALF_WIDTH = warshipDeck.halfWidth;

export function getHullHalfWidth(length: number): number {
  return (length === 1 ? gunboatHull : warshipHull).halfWidth;
}

type Point = readonly [x: number, y: number];

function toPathPoints(...points: readonly Point[]): string {
  return points
    .flat()
    .map((value) => Number(value.toFixed(3)))
    .join(" ");
}

/** 舳先の先から、まっすぐな両わきが始まる所まで。 */
function startAtBow({ bowReach, bowShoulder, halfWidth }: HullShape): string {
  const length = bowReach + bowShoulder;
  const controls: Point[] = [
    [length * 0.18 - bowReach, -halfWidth * 0.57],
    [length * 0.52 - bowReach, -halfWidth],
  ];
  return `M${toPathPoints([-bowReach, 0])}C${toPathPoints(...controls, [bowShoulder, -halfWidth])}`;
}

/** 反対のわきから、舳先の先へ戻って閉じる。 */
function closeAtBow({ bowReach, bowShoulder, halfWidth }: HullShape): string {
  const length = bowReach + bowShoulder;
  const controls: Point[] = [
    [length * 0.52 - bowReach, halfWidth],
    [length * 0.18 - bowReach, halfWidth * 0.57],
  ];
  return `L${toPathPoints([bowShoulder, halfWidth])}C${toPathPoints(...controls, [-bowReach, 0])}Z`;
}

/** 片方のわきから、艫を回って反対のわきまで。`lastCenter` は、艫のあるマスの中心。 */
function roundStern(
  { sternReach, sternShoulder, halfWidth }: HullShape,
  lastCenter = 0,
): string {
  const shoulder = lastCenter + sternShoulder;
  const end = lastCenter + sternReach;
  const curveX = shoulder + (end - shoulder) * 0.66;
  return [
    `L${toPathPoints([shoulder, -halfWidth])}`,
    `C${toPathPoints([curveX, -halfWidth], [end, -halfWidth * 0.57], [end, 0])}`,
    `S${toPathPoints([curveX, halfWidth], [shoulder, halfWidth])}`,
  ].join("");
}

function getBowPath(shape: HullShape): string {
  const seam = toPathPoints(
    [SEAM_REACH, -shape.halfWidth],
    [SEAM_REACH, shape.halfWidth],
  );
  return `${startAtBow(shape)}L${seam}${closeAtBow(shape)}`;
}

function getSternPath(shape: HullShape): string {
  const start = toPathPoints([-SEAM_REACH, -shape.halfWidth]);
  const end = toPathPoints([-SEAM_REACH, shape.halfWidth]);
  return `M${start}${roundStern(shape)}L${end}Z`;
}

function getWholePath(shape: HullShape, length: number): string {
  return `${startAtBow(shape)}${roundStern(shape, length - 1)}${closeAtBow(shape)}`;
}

export const bowPaths = {
  hull: getBowPath(warshipHull),
  deck: getBowPath(warshipDeck),
} as const;

export const sternPaths = {
  hull: getSternPath(warshipHull),
  deck: getSternPath(warshipDeck),
} as const;

export const gunboatPaths = {
  hull: getWholePath(gunboatHull, 1),
  deck: getWholePath(getDeck(gunboatHull), 1),
} as const;

/** 1隻の船体の輪郭を、継ぎ目の無い1本の線にする。左端のマスの中心を原点にする。 */
export function getHullOutline(length: number): string {
  return length === 1 ? gunboatPaths.hull : getWholePath(warshipHull, length);
}
