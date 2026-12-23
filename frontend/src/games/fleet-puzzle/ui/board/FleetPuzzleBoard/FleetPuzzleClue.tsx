import type { ReactNode } from "react";

import type { FleetPuzzleLineView } from "@/games/fleet-puzzle/puzzle/board-view";

type FleetPuzzleClueProps = {
  view: FleetPuzzleLineView;
  disabled: boolean;
  focusable: boolean;
  overlay: ReactNode;
  onPress: () => void;
  onFocus: () => void;
};

const axisNames = { row: "行目", column: "列目" } as const;

export function FleetPuzzleClue({
  view: { line, clue, state },
  disabled,
  focusable,
  overlay,
  onPress,
  onFocus,
}: FleetPuzzleClueProps) {
  return (
    <button
      type="button"
      aria-label={`${line.index + 1}${axisNames[line.axis]}の数字 ${clue}`}
      data-clue-state={state}
      data-violated={state === "over" || undefined}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      onFocus={onFocus}
      // 指とマウスの入力は盤面で座標から受けるので、キーボードの押下だけを受ける。
      onClick={(event) => {
        if (event.detail === 0) {
          onPress();
        }
      }}
      className="group relative flex min-h-0 min-w-0 items-center justify-center font-semibold text-(--sea-ink) text-[length:calc(var(--fleet-puzzle-cell-size)*0.5)] leading-none tabular-nums outline-none transition-[color] duration-0 focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-ring data-violated:text-(--sea-alert) data-violated:delay-[240ms] disabled:cursor-default"
    >
      {/* 重ねる印まで薄くしないよう、数字だけを薄くする。 */}
      <span className="group-data-[clue-state=exact]:opacity-45">{clue}</span>
      {overlay}
    </button>
  );
}
