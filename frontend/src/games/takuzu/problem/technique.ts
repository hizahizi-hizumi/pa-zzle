export const takuzuTechniques = [
  "adjacency",
  "count-completion",
  "single-remaining",
  "duplicate-avoidance",
  "general-line",
] as const;

export type TakuzuTechnique = (typeof takuzuTechniques)[number];
