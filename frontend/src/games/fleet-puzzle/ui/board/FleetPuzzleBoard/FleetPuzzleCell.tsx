import type { ReactNode } from "react";

import type { FleetPuzzleCellView } from "@/games/fleet-puzzle/puzzle/board-view";
import type { FleetPuzzleReadShape } from "@/games/fleet-puzzle/puzzle/ships";
import { FleetPuzzleShipPart } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShipPart";

type FleetPuzzleCellProps = {
  row: number;
  column: number;
  view: FleetPuzzleCellView;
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
  undecided: "船",
} as const satisfies Record<FleetPuzzleReadShape, string>;

function describeCell({ given, mark, ship }: FleetPuzzleCellView): string {
  const content =
    ship === null ? (mark === "water" ? "海" : "空白") : shapeNames[ship.shape];
  return given ? `${content} 最初から` : content;
}

export function FleetPuzzleCell({
  row,
  column,
  view,
  disabled,
  focusable,
  overlay,
  onPress,
  onFocus,
}: FleetPuzzleCellProps) {
  const { given, mark, ship, violating } = view;
  return (
    <button
      type="button"
      aria-label={`${row + 1}行${column + 1}列 ${describeCell(view)}`}
      data-given={given || undefined}
      data-mark={mark ?? "blank"}
      data-violated={violating || undefined}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      onFocus={onFocus}
      // 指とマウスの入力は盤面で座標から受けるので、キーボードの押下だけを受ける。
      onClick={(event) => {
        if (event.detail === 0) {
          onPress();
        }
      }}
      className="relative min-h-0 min-w-0 bg-(--sea-water) shadow-[inset_0_0_0_1px_var(--sea-grid-line)] outline-none data-[mark=blank]:bg-(--sea-haze) focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-ring disabled:cursor-default"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        className="pointer-events-none absolute inset-0 size-full"
      >
        {ship === null ? (
          mark === "water" && (
            <path
              d="M26 54q12-12 24 0t24 0"
              className="fill-none stroke-(--sea-water-ripple)"
              strokeWidth={given ? 10 : 6}
              strokeLinecap="round"
            />
          )
        ) : (
          <g data-ship="" className="[transform-box:view-box] origin-center">
            <FleetPuzzleShipPart ship={ship} violating={violating} />
          </g>
        )}
      </svg>
      {overlay}
    </button>
  );
}
