/**
 * 次に置く数字の前後でいちばん近い数字を示すときの倍率。
 * 1と最後の数字は形がマスの縁まで伸びるので、隣の丸と斜めの線に掛からないよう、大きくする量を抑える。
 */
export const S: string = (globalThis as { __s?: string }).__s ?? "q";
const table: Record<string, [number, number, number, number, number]> = {
  // 丸, 数字, しっぽと頭の丸, しっぽと頭の数字, 並んだ数字
  now: [1.4, 1.5, 1.25, 1.4, 1.45],
  p: [1.2, 1.25, 1.15, 1.2, 1.15],
  q: [1.4, 1.2, 1.25, 1.15, 1.4],
  r: [1, 1.15, 1, 1.1, 1],
};
const t = table[S]!;
export const emphasizedScales = {
  middle: { bead: t[0], number: t[1] },
  end: { bead: t[2], number: t[3] },
};

/** 並んだ数字の、選んだ数字の倍率。隣の数字に掛からない大きさにする。 */
export const SELECTED_PAD_NUMBER_SCALE = t[4];

/** 選ぶ数字が替わったときに、丸と数字をふくらませる・戻す動き。 */
export const numberEmphasisTransitionClassName =
  "transition-[scale] duration-(--duration-slow) ease-standard motion-reduce:transition-none";
