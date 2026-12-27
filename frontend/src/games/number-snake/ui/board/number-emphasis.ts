/** 次に置く数字の前後でいちばん近い数字を示すときの倍率。 */
export const emphasizedScales = {
  middle: { bead: 1.4, number: 1.2 },
  end: { bead: 1.28, number: 1.15 },
} as const;

/** 並んだ数字の、選んだ数字の倍率。外の輪が、隣の数字にも欄の上下の端にも掛からない大きさにする。 */
export const SELECTED_PAD_NUMBER_SCALE = 1.28;

/** 選ぶ数字が替わったときに、丸と数字をふくらませる・戻す動き。 */
export const numberEmphasisTransitionClassName =
  "transition-[scale] duration-(--duration-slow) ease-standard motion-reduce:transition-none";
