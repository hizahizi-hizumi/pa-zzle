import { TutorialCue } from "@/components/TutorialCue";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import type { NurikabeCellCue } from "@/games/nurikabe/ui/board/cell-cue";
import { nurikabeCellNames } from "@/games/nurikabe/ui/board/cell-names";
import {
  CELL_ATTRIBUTE,
  CLAY_COVER_ATTRIBUTE,
  CLUE_ATTRIBUTE,
  ISLAND_MARK_ATTRIBUTE,
  SAND_COVER_ATTRIBUTE,
} from "@/games/nurikabe/ui/board/NurikabeBoard/garden-attributes";
import { ClueStone } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeCell/ClueStone";
import { MossBlooms } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeCell/MossBlooms";
import { Sprout } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeCell/Sprout";
import { cn } from "@/lib/utils";

type NurikabeCellProps = {
  width: number;
  height: number;
  cellIndex: number;
  view: NurikabeCellView;
  inClosedIsland: boolean;
  solved: boolean;
  clearWaveStep: number | null;
  bloomStep: number | null;
  disabled: boolean;
  cue: NurikabeCellCue | undefined;
  spotlit: boolean;
  isTabStop: boolean;
  onPress: (cellIndex: number) => void;
  onFocus: (cellIndex: number) => void;
};

function describeCell(
  { cell, clue, violating }: NurikabeCellView,
  inClosedIsland: boolean,
): string {
  return [
    clue === null ? nurikabeCellNames[cell] : `数字${clue}`,
    ...(inClosedIsland ? ["囲んだ庭"] : []),
    ...(violating ? ["ルールに合わない"] : []),
  ].join(" ");
}

/** 塗る動きと完成の光の四角が、盤の丸い角からはみ出さないようにする。 */
function getBoardCornerClassName(
  row: number,
  column: number,
  width: number,
  height: number,
): string {
  return cn(
    row === 0 && column === 0 && "rounded-tl-lg",
    row === 0 && column === width - 1 && "rounded-tr-lg",
    row === height - 1 && column === 0 && "rounded-bl-lg",
    row === height - 1 && column === width - 1 && "rounded-br-lg",
  );
}

export function NurikabeCell({
  width,
  height,
  cellIndex,
  view,
  inClosedIsland,
  solved,
  clearWaveStep,
  bloomStep,
  disabled,
  cue,
  spotlit,
  isTabStop,
  onPress,
  onFocus,
}: NurikabeCellProps) {
  const { row, column } = getNurikabeCellPosition(width, cellIndex);
  const { cell, clue, violating } = view;
  return (
    <button
      type="button"
      aria-label={`${row + 1}行${column + 1}列 ${describeCell(view, inClosedIsland)}`}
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
      className="relative flex min-h-0 min-w-0 items-center justify-center outline-none focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-ring focus-visible:outline-solid disabled:cursor-default"
    >
      {cell === "sea" && clue === null ? (
        <span
          aria-hidden="true"
          data-clear-wave-step={clearWaveStep ?? undefined}
          className={cn(
            "absolute inset-0 overflow-hidden",
            getBoardCornerClassName(row, column, width, height),
            solved && "bg-(--nurikabe-wall-lit)",
          )}
        >
          <span
            {...{ [CLAY_COVER_ATTRIBUTE]: "" }}
            className="absolute inset-0 bg-(--nurikabe-clay) opacity-0"
          />
          <span
            {...{ [SAND_COVER_ATTRIBUTE]: "" }}
            className="absolute inset-0 bg-play-board opacity-0"
          />
        </span>
      ) : null}
      {bloomStep === null ? null : <MossBlooms step={bloomStep} />}
      {clue === null ? null : (
        <span
          aria-hidden="true"
          {...{ [CLUE_ATTRIBUTE]: "" }}
          className="relative flex size-full items-center justify-center"
        >
          <ClueStone
            clue={clue}
            violating={violating}
            onMoss={inClosedIsland}
          />
        </span>
      )}
      {clue === null && cell === "island" && !solved ? (
        <span
          aria-hidden="true"
          {...{ [ISLAND_MARK_ATTRIBUTE]: "" }}
          className="relative size-full"
        >
          <Sprout violating={violating} onMoss={inClosedIsland} />
        </span>
      ) : null}
      <TutorialSpotlight active={spotlit} className="inset-0" />
      {cue === undefined ? null : (
        <span
          aria-hidden="true"
          data-cell-cue={cue.kind}
          className="pointer-events-none absolute inset-1 z-10"
        >
          {cue.kind === "fitted" ? (
            <TutorialCue kind="acknowledgement" id={cue.id} ground="light" />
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
