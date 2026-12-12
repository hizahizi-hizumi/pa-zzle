import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { cn } from "@/lib/utils";

type NurikabeCellProps = {
  width: number;
  cellIndex: number;
  view: NurikabeCellView;
  /** 解き終えた盤面か。海を、水が満ちた色で描く。 */
  solved: boolean;
  /** クリアの波で光る順番。海でないマスは `null`。 */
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
      : { blank: "空白", sea: "海", island: "島の印" }[cell];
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

/**
 * マス1つの見た目と、キーボードと支援技術からマスを押す受け口。
 * ポインターでの押下は盤面がなぞりとして受けるので、ポインターから届く click（`detail` が 1 以上）は受けない。
 */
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
