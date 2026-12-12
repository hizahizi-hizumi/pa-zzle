import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { cn } from "@/lib/utils";

type NurikabeCellProps = {
  width: number;
  cellIndex: number;
  view: NurikabeCellView;
  /** クリアの波で光る順番。海でないマスは `null`。 */
  clearWaveStep: number | null;
  disabled: boolean;
  isTabStop: boolean;
  onPress: (cellIndex: number) => void;
  onFocus: (cellIndex: number) => void;
};

export const CELL_ATTRIBUTE = "data-cell";
export const CLUE_ATTRIBUTE = "data-nurikabe-clue";

function describeCell({ cell, clue, violating, settled }: NurikabeCellView) {
  const state =
    clue !== null
      ? `数字${clue}${settled ? " 閉じた島" : ""}`
      : { blank: "空白", sea: "海", island: "島の印" }[cell];
  return violating ? `${state} 違反` : state;
}

/**
 * マス1つの見た目と、キーボードと支援技術からマスを押す受け口。
 * ポインターでの押下は盤面がなぞりとして受けるので、ポインターから届く click（`detail` が 1 以上）は受けない。
 */
export function NurikabeCell({
  width,
  cellIndex,
  view,
  clearWaveStep,
  disabled,
  isTabStop,
  onPress,
  onFocus,
}: NurikabeCellProps) {
  const { row, column } = getNurikabeCellPosition(width, cellIndex);
  const { cell, clue, violating, settled } = view;

  return (
    <button
      type="button"
      aria-label={`${row + 1}行${column + 1}列 ${describeCell(view)}`}
      {...{ [CELL_ATTRIBUTE]: cellIndex }}
      disabled={disabled}
      tabIndex={isTabStop ? 0 : -1}
      onFocus={() => onFocus(cellIndex)}
      onClick={(event) => {
        if (event.detail === 0) {
          onPress(cellIndex);
        }
      }}
      className={cn(
        "relative flex min-h-0 min-w-0 items-center justify-center border-border border-r border-b outline-none focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-ring focus-visible:outline-solid disabled:cursor-default",
        violating && cell !== "sea" && "bg-destructive/15",
      )}
    >
      {cell === "sea" && clue === null ? (
        <span
          aria-hidden="true"
          data-clear-wave-step={clearWaveStep ?? undefined}
          className={cn(
            "absolute inset-0",
            violating ? "bg-destructive" : "bg-foreground",
          )}
        />
      ) : null}
      {clue !== null ? (
        <span
          aria-hidden="true"
          {...{ [CLUE_ATTRIBUTE]: "" }}
          className={cn(
            "font-semibold tabular-nums leading-none",
            violating
              ? "text-destructive"
              : settled
                ? "text-muted-foreground"
                : "text-foreground",
          )}
        >
          {clue}
        </span>
      ) : null}
      {clue === null && cell === "island" ? (
        <span
          aria-hidden="true"
          className={cn(
            "size-[22%] rounded-full",
            violating ? "bg-destructive" : "bg-foreground",
          )}
        />
      ) : null}
    </button>
  );
}
