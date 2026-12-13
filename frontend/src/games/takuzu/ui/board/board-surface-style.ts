// 盤面と遊び方の図で、外枠とマスの地を同じ見え方にする。

/**
 * 画面のまわりの生成りの 4px の縁。盤面の箱の外へ影で描き、盤面の箱は画面の地だけにする。
 * チュートリアルの覆いは盤面の箱を覆う範囲にするので、縁を箱の中に描くと、覆った間だけ縁の内側が画面の色で薄まるため。
 */
export const takuzuBoardFrameClassName =
  "rounded-[3px] shadow-[0_0_0_4px_var(--terminal-bezel)]";

/**
 * 遊び方の図の、盤面と同じ見え方の縁。図は置き場所の中に収めるので、縁の内側 2px を図の箱の中に、外側 2px を影で描く。
 */
export const takuzuFigureFrameClassName =
  "rounded-[3px] border-2 border-(--terminal-bezel) shadow-[0_0_0_2px_var(--terminal-bezel)]";

/** 画面の地。平らな1色で塗り、マスの間に線を引かず、画面の1文字分の升目としてマスを並べる。 */
export const takuzuCellSurfaceClassName = "bg-(--terminal-screen)";
