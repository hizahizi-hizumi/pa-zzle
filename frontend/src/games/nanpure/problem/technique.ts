export const nanpureTechniques = [
  "full-house",
  "hidden-single-block",
  "hidden-single-line",
  "naked-single",
  "locked-candidates",
  "naked-pair",
  "hidden-pair",
  "naked-triple",
  "hidden-triple",
  "x-wing",
  "swordfish",
  "xy-wing",
  "xyz-wing",
] as const;

export type NanpureTechnique = (typeof nanpureTechniques)[number];

const placementTechniques: ReadonlySet<NanpureTechnique> = new Set([
  "full-house",
  "hidden-single-block",
  "hidden-single-line",
  "naked-single",
]);

export function isNanpurePlacementTechnique(
  technique: NanpureTechnique,
): boolean {
  return placementTechniques.has(technique);
}

export function compareNanpureTechniqueDepth(
  left: NanpureTechnique,
  right: NanpureTechnique,
): number {
  return nanpureTechniques.indexOf(left) - nanpureTechniques.indexOf(right);
}

export function listNanpureTechniquesUpTo(
  limit: NanpureTechnique,
): readonly NanpureTechnique[] {
  return nanpureTechniques.slice(0, nanpureTechniques.indexOf(limit) + 1);
}
