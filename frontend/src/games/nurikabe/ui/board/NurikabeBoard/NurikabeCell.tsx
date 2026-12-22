import { TutorialCue } from "@/components/TutorialCue";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import type { NurikabeCellCue } from "@/games/nurikabe/ui/board/cell-cue";
import { nurikabeCellNames } from "@/games/nurikabe/ui/board/cell-names";
import { cn } from "@/lib/utils";

type NurikabeCellProps = {
  width: number;
  height: number;
  cellIndex: number;
  view: NurikabeCellView;
  bare: boolean;
  seaGround: "dark" | "light";
  solved: boolean;
  clearWaveStep: number | null;
  disabled: boolean;
  cue: NurikabeCellCue | undefined;
  spotlit: boolean;
  isTabStop: boolean;
  onPress: (cellIndex: number) => void;
  onFocus: (cellIndex: number) => void;
};

export const CELL_ATTRIBUTE = "data-cell";
export const CLUE_ATTRIBUTE = "data-nurikabe-clue";
const SEA_ATTRIBUTE = "data-nurikabe-sea";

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
  height,
  cellIndex,
  view,
  bare,
  seaGround,
  solved,
  clearWaveStep,
  disabled,
  cue,
  spotlit,
  isTabStop,
  onPress,
  onFocus,
}: NurikabeCellProps) {
  const { row, column } = getNurikabeCellPosition(width, cellIndex);
  const { cell, clue, violating } = view;
  // 隣り合う海を罫で切らずに1つの墨のまとまりに見せるため、右と下の罫（マスの間の 1px）の上まで塗る。盤面の端では枠に重ねない。
  const seaAreaClassName = cn(
    "top-0 left-0",
    column === width - 1 ? "right-0" : "-right-px",
    row === height - 1 ? "bottom-0" : "-bottom-px",
  );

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
        !bare &&
          (violating && cell !== "sea"
            ? "bg-(--nurikabe-shu-wash)"
            : "bg-(--nurikabe-paper)"),
      )}
    >
      {!bare && cell === "sea" && clue === null ? (
        <span
          aria-hidden="true"
          {...{ [SEA_ATTRIBUTE]: "" }}
          data-clear-wave-step={clearWaveStep ?? undefined}
          className={cn(
            "absolute",
            seaAreaClassName,
            getSeaColorClassName(violating, solved),
          )}
        />
      ) : null}
      {!bare && clue !== null ? (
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
      {!bare && clue === null && cell === "island" ? (
        <span
          aria-hidden="true"
          className={cn(
            "size-[20%] rounded-full",
            violating ? "bg-(--nurikabe-shu)" : "bg-(--nurikabe-ink)",
          )}
        />
      ) : null}
      <TutorialSpotlight
        active={spotlit}
        className={
          // 隣り合う海の間の罫だけが覆われて残らないよう、海が塗る範囲と同じにする。
          cell === "sea" ? seaAreaClassName : "inset-0"
        }
      />
      {cue === undefined ? null : (
        <span
          aria-hidden="true"
          data-cell-cue={cue.kind}
          className="pointer-events-none absolute inset-1 z-10"
        >
          {cue.kind === "fitted" ? (
            <TutorialCue
              kind="acknowledgement"
              id={cue.id}
              ground={cell === "sea" ? seaGround : "light"}
            />
          ) : (
            <TutorialCue
              kind="pointer"
              placement="center"
              recallId={cue.recallId}
              ground="light"
            />
          )}
        </span>
      )}
    </button>
  );
}
