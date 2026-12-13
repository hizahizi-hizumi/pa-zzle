import type { NanpureUnitKind } from "@/games/nanpure/puzzle/rules";

const unitNames = {
  row: "行",
  column: "列",
  block: "ブロック",
} as const satisfies Record<NanpureUnitKind, string>;

export function describeNanpureConflictKinds(
  kinds: readonly NanpureUnitKind[],
  { also }: { also: boolean },
): string | undefined {
  if (kinds.length === 0) {
    return undefined;
  }
  const names = kinds.map((kind) => unitNames[kind]).join("・");
  return `${names}${also ? "でも" : "で"}重なる`;
}
