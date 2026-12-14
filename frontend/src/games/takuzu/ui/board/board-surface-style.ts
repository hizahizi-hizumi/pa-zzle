/** チュートリアルの覆いが盤面の箱を覆っても縁の色を変えないよう、箱の外に縁を描く。 */
export const takuzuBoardFrameClassName =
  "rounded-[3px] shadow-[0_0_0_4px_var(--terminal-bezel)]";

/** 図は置き場所の中に収めつつ、盤面と同じ見え方の縁にする。 */
export const takuzuFigureFrameClassName =
  "rounded-[3px] border-2 border-(--terminal-bezel) shadow-[0_0_0_2px_var(--terminal-bezel)]";

export const takuzuCellSurfaceClassName = "bg-(--terminal-screen)";
