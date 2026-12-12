import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import type { LightUpCellView } from "@/games/light-up/session/session";

const clueStateNames = {
  short: "足りない",
  exact: "ちょうど",
  over: "多すぎる",
} as const satisfies Record<NonNullable<LightUpCellView["clueState"]>, string>;

/** マスに置いたものの読み上げの名前。盤面と、遊び方の触れる例で同じ名前を使う。 */
export const lightUpPlacementNames = {
  bulb: "電球",
  mark: "置かない印",
} as const satisfies Record<Exclude<LightUpPlacement, null>, string>;

function describeContent(view: LightUpCellView): string[] {
  const { square } = view;
  if (square.kind === "black") {
    if (square.clue === null) {
      return ["柱"];
    }
    // 比べは、まだ伝えていないとき（チュートリアルの数字のルールの前）は無いので、数字だけを読む。
    return [
      `柱 数字${square.clue}`,
      ...(view.clueState === null ? [] : [clueStateNames[view.clueState]]),
    ];
  }
  return [
    view.placement === null ? "空白" : lightUpPlacementNames[view.placement],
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
