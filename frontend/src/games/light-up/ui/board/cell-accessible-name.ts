import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import type { LightUpCellView } from "@/games/light-up/session/session";

const clueStateNames = {
  short: "足りない",
  exact: "ちょうど",
  over: "多すぎる",
} as const satisfies Record<NonNullable<LightUpCellView["clueState"]>, string>;

export const lightUpPlacementNames = {
  bulb: "カメラ",
  mark: "置かない印",
} as const satisfies Record<Exclude<LightUpPlacement, null>, string>;

function describeContent(view: LightUpCellView): string[] {
  const { square } = view;
  if (square.kind === "black") {
    if (square.clue === null) {
      return ["壁"];
    }
    // チュートリアルで数字のルールを伝える前は、比べが無い。
    return [
      `壁 数字${square.clue}`,
      ...(view.clueState === null ? [] : [clueStateNames[view.clueState]]),
    ];
  }
  return [
    view.placement === null ? "空白" : lightUpPlacementNames[view.placement],
    view.lit ? "映っている" : "死角",
    ...(view.conflicting ? ["映り合う"] : []),
  ];
}

export function getLightUpCellAccessibleName(
  { row, column }: { row: number; column: number },
  view: LightUpCellView,
): string {
  return [`${row + 1}行${column + 1}列`, ...describeContent(view)].join(" ");
}
