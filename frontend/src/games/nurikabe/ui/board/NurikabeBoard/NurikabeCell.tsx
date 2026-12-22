import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { nurikabeCellNames } from "@/games/nurikabe/ui/board/cell-names";
import { cn } from "@/lib/utils";

type NurikabeCellProps = {
  width: number;
  cellIndex: number;
  view: NurikabeCellView;
  solved: boolean;
  clearWaveStep: number | null;
  disabled: boolean;
  isTabStop: boolean;
  onPress: (cellIndex: number) => void;
  onFocus: (cellIndex: number) => void;
};

export const CELL_ATTRIBUTE = "data-cell";
export const CLUE_ATTRIBUTE = "data-nurikabe-clue";
export const SEA_ATTRIBUTE = "data-nurikabe-sea";

function describeCell({ cell, clue, violating, settled }: NurikabeCellView) {
  const state =
    clue !== null
      ? `数字${clue}${settled ? " 閉じた島" : ""}`
      : nurikabeCellNames[cell];
  return violating ? `${state} 違反` : state;
}

function getSeaColorClassName(violating: boolean, solved: boolean): string {
  if (solved) return "bg-(--nurikabe-sea)";
  return violating ? "bg-(--nurikabe-shu)" : "bg-(--nurikabe-ink)";
}

function getInkColorClassName(view: NurikabeCellView): string {
  if (view.violating) return "text-(--nurikabe-shu)";
  return view.settled ? "text-(--nurikabe-ink-faded)" : "text-(--nurikabe-ink)";
}

export function NurikabeCell({
  width,
  cellIndex,
  view,
  solved,
  clearWaveStep,
  disabled,
  isTabStop,
  onPress,
  onFocus,
}: NurikabeCellProps) {
  const { row, column } = getNurikabeCellPosition(width, cellIndex);
  const { cell, clue, violating } = view;

  return (
    <button
      type="button"
      aria-label={`${row + 1}行${column + 1}列 ${describeCell(view)}`}
      {...{ [CELL_ATTRIBUTE]: cellIndex }}
      disabled={disabled}
      tabIndex={isTabStop ? 0 : -1}
      onFocus={() => onFocus(cellIndex)}
      onClick={(event) => {
        // ポインターでの押下は盤面がなぞりとして受けるので、キーボードと支援技術から届く click だけを受ける。
        if (event.detail === 0) {
          onPress(cellIndex);
        }
      }}
      className={cn(
        "relative flex min-h-0 min-w-0 items-center justify-center outline-none focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-ring focus-visible:outline-solid disabled:cursor-default",
        violating && cell !== "sea"
          ? "bg-(--nurikabe-shu-wash)"
          : "bg-(--nurikabe-paper)",
      )}
    >
      {cell === "sea" && clue === null ? (
        // 右と下の罫（マスの間の 1px）の上まで塗り、隣り合う海を罫で切らずに1つの墨のまとまりに見せる。
        <span
          aria-hidden="true"
          {...{ [SEA_ATTRIBUTE]: "" }}
          data-clear-wave-step={clearWaveStep ?? undefined}
          className={cn(
            "absolute top-0 -right-px -bottom-px left-0",
            getSeaColorClassName(violating, solved),
          )}
        />
      ) : null}
      {clue !== null ? (
        <span
          aria-hidden="true"
          {...{ [CLUE_ATTRIBUTE]: "" }}
          className={cn(
            "font-bold tabular-nums leading-none",
            getInkColorClassName(view),
          )}
        >
          {clue}
        </span>
      ) : null}
      {clue === null && cell === "island" ? (
        <span
          aria-hidden="true"
          className={cn(
            "size-[20%] rounded-full",
            violating ? "bg-(--nurikabe-shu)" : "bg-(--nurikabe-ink)",
          )}
        />
      ) : null}
    </button>
  );
}
