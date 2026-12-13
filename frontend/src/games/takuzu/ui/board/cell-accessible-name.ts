import type { TakuzuLine } from "@/games/takuzu/puzzle/board";
import type {
  TakuzuCellView,
  TakuzuLineViolationView,
} from "@/games/takuzu/session/session";
import { takuzuTileNames } from "@/games/takuzu/ui/board/tile-names";

const lineAxisNames = {
  row: "行",
  column: "列",
} as const satisfies Record<TakuzuLine["axis"], string>;

export function listTakuzuLineViolationNames(
  violation: TakuzuLineViolationView | undefined,
): string[] {
  if (!violation) {
    return [];
  }
  return [
    violation.overfilled ? `${lineAxisNames[violation.axis]}の個数超過` : null,
    violation.duplicated ? `${lineAxisNames[violation.axis]}の重複` : null,
  ].filter((name) => name !== null);
}

export function getTakuzuCellAccessibleName(
  { row, column }: { row: number; column: number },
  view: TakuzuCellView,
  lineViolationNames: readonly string[],
): string {
  const content = view.cell === null ? "空き" : takuzuTileNames[view.cell];
  const qualifiers = [
    view.given ? "固定" : null,
    view.inViolatingRun ? "3連続" : null,
    ...lineViolationNames,
  ].filter((qualifier) => qualifier !== null);
  return [`${row + 1}行${column + 1}列`, content, ...qualifiers].join(" ");
}
