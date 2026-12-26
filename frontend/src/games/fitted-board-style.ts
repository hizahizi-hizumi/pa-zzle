type FittedBoardLimits = {
  maxWidth: string;
  /** 盤面の上と下に空ける長さの合計。 */
  blockSpace?: string;
};

/** 大きさを持つコンテナの中に、盤面の縦横の比を保ったまま収まるいちばん大きい箱にする。 */
export function getFittedBoardStyle(
  { width, height }: { width: number; height: number },
  { maxWidth, blockSpace = "0px" }: FittedBoardLimits,
): { width: string; aspectRatio: string } {
  return {
    width: `min(100cqw, (100cqh - ${blockSpace}) * ${width / height}, ${maxWidth})`,
    aspectRatio: `${width} / ${height}`,
  };
}
