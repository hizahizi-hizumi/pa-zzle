/**
 * 次に置く数字の前後でいちばん近い数字を示すときの倍率。
 * 1と最後の数字は形がマスの縁まで伸びるので、隣の丸と斜めの線に掛からないよう、大きくする量を抑える。
 */
export const emphasizedScales = {
  middle: { bead: 1.4, number: 1.5 },
  end: { bead: 1.25, number: 1.4 },
} as const;

/** 並んだ数字の、選んだ数字の倍率。隣の数字に掛からない大きさにする。 */
export const SELECTED_PAD_NUMBER_SCALE = 1.45;

/** 選ぶ数字が替わったときに、丸と数字をふくらませる・戻す動き。 */
export const numberEmphasisTransitionClassName =
  "transition-[scale] duration-(--duration-slow) ease-standard motion-reduce:transition-none";
