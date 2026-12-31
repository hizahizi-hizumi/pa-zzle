import type { ReactNode } from "react";

import type { FleetPuzzleCellView } from "@/games/fleet-puzzle/puzzle/board-view";
import type { FleetPuzzleReadShape } from "@/games/fleet-puzzle/puzzle/ships";
import { boardFocusClassName } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/board-focus";

type FleetPuzzleCellProps = {
  row: number;
  column: number;
  view: FleetPuzzleCellView;
  completed: boolean;
  disabled: boolean;
  focusable: boolean;
  overlay: ReactNode;
  onPress: () => void;
  onFocus: () => void;
};

const shapeNames = {
  left: "船の左端",
  right: "船の右端",
  top: "船の上端",
  bottom: "船の下端",
  middle: "船の途中",
  single: "1マスの船",
  bent: "曲がった船",
} as const satisfies Record<FleetPuzzleReadShape, string>;

function describeCell(
  { given, mark, ship }: FleetPuzzleCellView,
  completed: boolean,
): string {
  const content =
    ship === null
      ? mark === "water" || completed
        ? "海"
        : "空白"
      : shapeNames[ship.shape];
  return [
    content,
    given === null ? "" : " 最初から",
    (ship?.violation ?? null) !== null ? " 決まりに反している" : "",
  ].join("");
}

/** マスの姿は盤面の絵が描くので、ここは押す所・選んだ枠・重ねる印だけを持つ。 */
export function FleetPuzzleCell({
  row,
  column,
  view,
  completed,
  disabled,
  focusable,
  overlay,
  onPress,
  onFocus,
}: FleetPuzzleCellProps) {
  return (
    <button
      type="button"
      aria-label={`${row + 1}行${column + 1}列 ${describeCell(view, completed)}`}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      onFocus={onFocus}
      // 指とマウスの入力は盤面で座標から受けるので、キーボードの押下だけを受ける。
      onClick={(event) => {
        if (event.detail === 0) {
          onPress();
        }
      }}
      className={`relative min-h-0 min-w-0 disabled:cursor-default ${boardFocusClassName}`}
    >
      {overlay}
    </button>
  );
}
