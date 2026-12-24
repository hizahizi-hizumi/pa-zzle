import type { ReactNode } from "react";

import type { FleetPuzzleLineView } from "@/games/fleet-puzzle/puzzle/board-view";
import { boardFocusClassName } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/board-focus";

type FleetPuzzleClueProps = {
  view: FleetPuzzleLineView;
  disabled: boolean;
  focusable: boolean;
  overlay: ReactNode;
  onPress: () => void;
  onFocus: () => void;
};

const axisNames = { row: "行目", column: "列目" } as const;

type ClueAppearance = "short" | "fillable" | "settled" | "over";

const appearanceClassNames = {
  short: "text-(--sea-ink)",
  // 押すと残りが海になる間だけ、海の色の札にして押せることを示す。
  fillable: "bg-(--sea-fillable-ground) text-(--sea-fillable-ink)",
  settled: "text-(--sea-settled-ink)",
  over: "bg-(--sea-alert) text-(--sea-alert-ink)",
} as const satisfies Record<ClueAppearance, string>;

const appearanceDescriptions = {
  short: "",
  fillable: " 合っている",
  settled: " 合っている",
  over: " 船が多い",
} as const satisfies Record<ClueAppearance, string>;

function getAppearance({
  state,
  fillable,
}: FleetPuzzleLineView): ClueAppearance {
  if (state !== "exact") {
    return state;
  }
  return fillable ? "fillable" : "settled";
}

export function FleetPuzzleClue({
  view,
  disabled,
  focusable,
  overlay,
  onPress,
  onFocus,
}: FleetPuzzleClueProps) {
  const { line, clue } = view;
  const appearance = getAppearance(view);
  return (
    <button
      type="button"
      aria-label={`${line.index + 1}${axisNames[line.axis]}の数字 ${clue}${appearanceDescriptions[appearance]}`}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      onFocus={onFocus}
      // 指とマウスの入力は盤面で座標から受けるので、キーボードの押下だけを受ける。
      onClick={(event) => {
        if (event.detail === 0) {
          onPress();
        }
      }}
      className={`relative flex min-h-0 min-w-0 items-center justify-center disabled:cursor-default ${boardFocusClassName}`}
    >
      <span
        data-clue={`${line.axis}:${line.index}`}
        className={`flex size-[calc(var(--fleet-puzzle-cell-size)*0.68)] items-center justify-center rounded-full font-bold font-sans text-[length:calc(var(--fleet-puzzle-cell-size)*0.46)] leading-none tabular-nums transition-colors duration-(--duration-normal) motion-reduce:transition-none ${appearanceClassNames[appearance]}`}
      >
        {clue}
      </span>
      {overlay}
    </button>
  );
}
