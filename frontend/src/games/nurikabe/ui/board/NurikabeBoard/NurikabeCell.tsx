import type { ReactNode } from "react";

import { TutorialCue } from "@/components/TutorialCue";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import type { NurikabeCellCue } from "@/games/nurikabe/ui/board/cell-cue";
import { nurikabeCellNames } from "@/games/nurikabe/ui/board/cell-names";
import {
  CELL_ATTRIBUTE,
  CLUE_ATTRIBUTE,
  ISLAND_MARK_ATTRIBUTE,
  UNPAINTED_COVER_ATTRIBUTE,
} from "@/games/nurikabe/ui/board/NurikabeBoard/garden-attributes";
import { ClueDigits } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeCell/ClueDigits";
import { IslandMark } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeCell/IslandMark";

type NurikabeCellProps = {
  width: number;
  height: number;
  cellIndex: number;
  view: NurikabeCellView;
  inClosedIsland: boolean;
  solved: boolean;
  clearWaveStep: number | null;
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

function renderCue(cue: NurikabeCellCue): ReactNode {
  switch (cue.kind) {
    case "fitted":
      return <TutorialCue kind="acknowledgement" id={cue.id} ground="light" />;
    case "marked":
      return <TutorialCue kind="mark" recallId={cue.recallId} ground="light" />;
    case "pointed":
      return (
        <TutorialCue
          kind="pointer"
          placement="center"
          recallId={cue.recallId}
          ground="light"
        />
      );
  }
}

export function NurikabeCell({
  width,
  height,
  cellIndex,
  view,
  inClosedIsland,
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
      className="relative flex min-h-0 min-w-0 items-center justify-center outline-none focus-visible:z-10 focus-visible:inset-ring-3 focus-visible:inset-ring-play-touch focus-visible:outline-3 focus-visible:outline-play-line focus-visible:outline-solid disabled:cursor-default"
    >
      {cell === "sea" && clue === null ? (
        <span
          aria-hidden="true"
          data-clear-wave-step={clearWaveStep ?? undefined}
          className="absolute inset-0 overflow-hidden"
        >
          <span
            {...{ [UNPAINTED_COVER_ATTRIBUTE]: "" }}
            // 塗る途中も、マスの線と盤の外枠を覆わない。
            className="absolute inset-(--border-width-play-rule) bg-play-ground opacity-0"
          />
        </span>
      ) : null}
      {clue === null ? null : (
        <span
          aria-hidden="true"
          {...{ [CLUE_ATTRIBUTE]: "" }}
          className="relative flex size-full items-center justify-center"
        >
          <ClueDigits
            clue={clue}
            violating={violating}
            done={inClosedIsland && !solved}
          />
        </span>
      )}
      {clue === null && cell === "island" && !solved ? (
        <span
          aria-hidden="true"
          {...{ [ISLAND_MARK_ATTRIBUTE]: "" }}
          className="relative size-full"
        >
          <IslandMark violating={violating} />
        </span>
      ) : null}
      <TutorialSpotlight active={spotlit} className="inset-0" />
      {cue === undefined ? null : (
        <span
          aria-hidden="true"
          data-cell-cue={cue.kind}
          className="pointer-events-none absolute inset-1 z-10"
        >
          {renderCue(cue)}
        </span>
      )}
    </button>
  );
}
