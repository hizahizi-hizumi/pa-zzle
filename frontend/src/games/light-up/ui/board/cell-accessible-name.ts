import type { LightUpCellView } from "@/games/light-up/session/session";

const clueStateNames = {
  short: "足りない",
  exact: "ちょうど",
  over: "多すぎる",
} as const satisfies Record<NonNullable<LightUpCellView["clueState"]>, string>;

const placementNames = {
  bulb: "電球",
  mark: "置かない印",
} as const;

function describeContent(view: LightUpCellView): string[] {
  const { square } = view;
  if (square.kind === "black") {
    return square.clue === null || view.clueState === null
      ? ["黒いマス"]
      : [`黒いマス 数字${square.clue}`, clueStateNames[view.clueState]];
  }
  return [
    view.placement === null ? "空白" : placementNames[view.placement],
    view.lit ? "照らされている" : "暗い",
    ...(view.conflicting ? ["照らし合う"] : []),
  ];
}

/** 盤面のマスの読み上げ名。位置・中身・照らされているか・違反の順に並べる。 */
export function getLightUpCellAccessibleName(
  { row, column }: { row: number; column: number },
  view: LightUpCellView,
): string {
  return [`${row + 1}行${column + 1}列`, ...describeContent(view)].join(" ");
}
