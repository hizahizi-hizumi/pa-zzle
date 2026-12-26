import type { TentsPlacement } from "@/games/tents/puzzle/board";
import type {
  TentsCellView,
  TentsCellViolation,
  TentsLineView,
} from "@/games/tents/session/session";

export const tentsPlacementNames = {
  tent: "テント",
  grass: "張らない印",
} as const satisfies Record<Exclude<TentsPlacement, null>, string>;

export const TENTS_EMPTY_CELL_NAME = "空き地";

const violationNames = {
  touching: "くっついている",
  treeless: "隣に木が無い",
  "same-tree": "同じ木にテントが2つ以上ある",
  blocked: "ふさがっている",
  unpairable: "テントが足りない",
} as const satisfies Record<TentsCellViolation, string>;

const lineStateNames = {
  short: "足りない",
  exact: "数字どおり",
  over: "数字より多い",
} as const satisfies Record<TentsLineView["state"], string>;

function getContentName({ square, placement }: TentsCellView): string {
  if (square === "tree") {
    return "木";
  }
  return placement === null
    ? TENTS_EMPTY_CELL_NAME
    : tentsPlacementNames[placement];
}

export function getTentsCellAccessibleName(
  { row, column }: { row: number; column: number },
  view: TentsCellView,
): string {
  return [
    `${row + 1}行${column + 1}列`,
    getContentName(view),
    ...view.violations.map((violation) => violationNames[violation]),
  ].join(" ");
}

export function getTentsLineAccessibleName(
  axis: "row" | "column",
  line: number,
  { tentCount, state }: TentsLineView,
): string {
  return `${line + 1}${axis === "row" ? "行" : "列"}目 テント${tentCount} ${lineStateNames[state]}`;
}
