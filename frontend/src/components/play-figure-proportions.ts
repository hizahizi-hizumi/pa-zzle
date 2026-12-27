/**
 * 盤に描く物の寸法。マスの一辺（点と点の間に線を引く盤では、点の間隔）を 1 とする。
 * 意味と使い分けは `PUZZLE-DESIGN.md` に従う。
 */
export const playFigureProportions = {
  dotRadius: 0.045,
  clueFontSize: 0.54,
  clueDiscRadius: 0.29,
  markReach: 0.1,
  drawnLineWidth: 0.11,
  solvedLineWidth: 0.16,
  solvedLightWidth: 0.04,
  smallestDiscRadius: 0.24,
  largestDiscRadius: 0.36,
} as const;
