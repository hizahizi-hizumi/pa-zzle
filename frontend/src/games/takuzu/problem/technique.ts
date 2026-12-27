/** PZL-005 の推論の段階 A〜E の順。 */
export const takuzuTechniques = [
  "adjacency",
  "count-completion",
  "single-remaining",
  "duplicate-avoidance",
  "general-line",
] as const;

export type TakuzuTechnique = (typeof takuzuTechniques)[number];
