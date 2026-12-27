/**
 * 真上から見た船体の輪郭。端のマスの中心を原点に、マス幅を 1 とし、尖った舳先を左に、平らに切った艫を右に向ける。
 * 盤面のマスごとの絵と一覧の影絵は、どれもここの寸法から作る。
 */

/** 端のマスの中心から、舳先と艫の先まで。決まりに反した船の縁が、マスの中に収まる長さにする。 */
const HULL_REACH = 0.4;

export const HULL_HALF_WIDTH = 0.29;

/** 隣のマスの船体との間に細い筋が見えないよう、続く側をマスの縁からわずかにはみ出させる。 */
export const SEAM_REACH = 0.51;

const STERN_CORNER = 0.07;

type HullShape = {
  /** 舳先の曲線の、先に近い側と両わきに近い側の、制御点の位置。 */
  bowControls: readonly [number, number];
  /** 端のマスの中心から見た、舳先の曲線が終わり、両わきがまっすぐになる所。 */
  bowShoulder: number;
  /** 端のマスの中心から見た、両わきが艫へすぼまり始める所。 */
  sternShoulder: number;
  sternHalfWidth: number;
};

const longShipHull: HullShape = {
  bowControls: [-0.3, -0.04],
  bowShoulder: 0.3,
  sternShoulder: -0.1,
  sternHalfWidth: 0.18,
};

const singleShipHull: HullShape = {
  bowControls: [-0.34, -0.2],
  bowShoulder: 0.02,
  sternShoulder: 0.1,
  sternHalfWidth: 0.21,
};

type Point = readonly [x: number, y: number];

function toPathPoints(...points: readonly Point[]): string {
  return points
    .flat()
    .map((value) => Number(value.toFixed(3)))
    .join(" ");
}

/** 片方のわきから、舳先の先を回って反対のわきまで。`M` か `L` で始める所へつなぐ。 */
function roundBow({ bowControls, bowShoulder }: HullShape): string {
  const [nearTip, nearSide] = bowControls;
  const tipSlope = HULL_HALF_WIDTH * 0.42;
  return [
    toPathPoints([bowShoulder, HULL_HALF_WIDTH]),
    `C${toPathPoints([nearSide, HULL_HALF_WIDTH], [nearTip, tipSlope], [-HULL_REACH, 0])}`,
    `C${toPathPoints([nearTip, -tipSlope], [nearSide, -HULL_HALF_WIDTH], [bowShoulder, -HULL_HALF_WIDTH])}`,
  ].join("");
}

/** 片方のわきから、艫を回って反対のわきまで。`lastCenter` は、艫のあるマスの中心。 */
function roundStern(
  { sternShoulder, sternHalfWidth }: HullShape,
  lastCenter = 0,
): string {
  const shoulder = lastCenter + sternShoulder;
  const end = lastCenter + HULL_REACH;
  const cornerStart = end - STERN_CORNER / 2;
  const corner = sternHalfWidth - STERN_CORNER;
  const taper = shoulder + (end - shoulder) * 0.45;
  return [
    toPathPoints([shoulder, -HULL_HALF_WIDTH]),
    `C${toPathPoints([taper, -HULL_HALF_WIDTH], [cornerStart - 0.04, -sternHalfWidth - 0.02], [cornerStart, -sternHalfWidth])}`,
    `Q${toPathPoints([end, -sternHalfWidth + 0.02], [end, -corner])}`,
    `L${toPathPoints([end, corner])}`,
    `Q${toPathPoints([end, sternHalfWidth - 0.02], [cornerStart, sternHalfWidth])}`,
    `C${toPathPoints([cornerStart - 0.04, sternHalfWidth + 0.02], [taper, HULL_HALF_WIDTH], [shoulder, HULL_HALF_WIDTH])}`,
  ].join("");
}

function getWholePath(shape: HullShape, length: number): string {
  return `M${roundBow(shape)}L${roundStern(shape, length - 1)}Z`;
}

/** 続く側を閉じない輪郭。塗ると、続く側もまっすぐに閉じる。 */
export const bowPath = `M${toPathPoints([SEAM_REACH, HULL_HALF_WIDTH])}L${roundBow(longShipHull)}L${toPathPoints([SEAM_REACH, -HULL_HALF_WIDTH])}`;
export const sternPath = `M${toPathPoints([-SEAM_REACH, -HULL_HALF_WIDTH])}L${roundStern(longShipHull)}L${toPathPoints([-SEAM_REACH, HULL_HALF_WIDTH])}`;
export const singleShipPath = getWholePath(singleShipHull, 1);

/** 1隻の船体の輪郭を、継ぎ目の無い1本の線にする。左端のマスの中心を原点にする。 */
export function getHullOutline(length: number): string {
  return length === 1 ? singleShipPath : getWholePath(longShipHull, length);
}
