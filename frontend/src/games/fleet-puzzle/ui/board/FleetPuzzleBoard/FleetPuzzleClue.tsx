import type { ReactNode } from "react";

import { playPartStyles } from "@/components/play-part-styles";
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
  short: playPartStyles.given,
  // 押すと残りが海になる間だけ、札の輪郭を付けて押せることを示す。白い面にすると、まだ合っていない数字より先に目に入る。
  fillable: `inset-ring-(length:--border-width-play-line) inset-ring-play-line ${playPartStyles.done}`,
  settled: playPartStyles.done,
  over: `bg-play-wrong ${playPartStyles.onFilledFace}`,
} satisfies Record<ClueAppearance, string>;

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
        className={`flex size-[1.44em] items-center justify-center rounded-full text-[length:min(var(--fleet-puzzle-cell-size)*0.48,max(1.375rem,6.38cqw))] leading-none transition-colors duration-(--duration-normal) motion-reduce:transition-none ${appearanceClassNames[appearance]}`}
      >
        {clue}
      </span>
      {overlay}
    </button>
  );
}
