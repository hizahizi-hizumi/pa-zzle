import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import {
  NANPURE_SIZE,
  type NanpureBoard as NanpureBoardState,
} from "@/games/nanpure/puzzle/board";
import type { NanpureNotes } from "@/games/nanpure/session/session";
import type { NanpureBoardSpotlight } from "@/games/nanpure/ui/board/board-spotlight";
import type { NanpureCellCue } from "@/games/nanpure/ui/board/cell-cue";
import { NanpureCell } from "@/games/nanpure/ui/board/NanpureBoard/NanpureCell";
import { NanpureUnitSpotlight } from "@/games/nanpure/ui/board/NanpureBoard/NanpureUnitSpotlight";
import { NanpureBoardLines } from "@/games/nanpure/ui/board/NanpureBoardLines";
import {
  getNanpureCellSelectionRelation,
  nanpureBoardOutlineClassName,
} from "@/games/nanpure/ui/board/nanpure-cell-tone";
import { cn } from "@/lib/utils";

const NANPURE_CELL_INDICES = Array.from(
  { length: NANPURE_SIZE * NANPURE_SIZE },
  (_, cellIndex) => cellIndex,
);

type NanpureBoardProps = {
  board: NanpureBoardState;
  clues: NanpureBoardState;
  notes: NanpureNotes;
  selectedCellIndex: number | null;
  conflictCellIndices: readonly number[];
  mistakeCellIndices: readonly number[];
  interactionDisabled?: boolean;
  sizeClassName?: string;
  cues?: readonly NanpureCellCue[];
  spotlight?: NanpureBoardSpotlight | null;
  onSelectCell: (cellIndex: number) => void;
};

export function NanpureBoard({
  board,
  clues,
  notes,
  selectedCellIndex,
  conflictCellIndices,
  mistakeCellIndices,
  interactionDisabled = false,
  sizeClassName = "w-full",
  cues = [],
  spotlight = null,
  onSelectCell,
}: NanpureBoardProps) {
  const cueByCellIndex = new Map(cues.map((cue) => [cue.cellIndex, cue]));
  const spotlitCells = new Set(spotlight?.cellIndices);
  const conflictCells = new Set(conflictCellIndices);
  const mistakeCells = new Set(mistakeCellIndices);
  const selectedValue =
    selectedCellIndex === null ? null : (board[selectedCellIndex] ?? null);

  return (
    // マスの数字の大きさを盤面の幅で抑え、狭く置いた盤面でも数字がマスに収まるようにする。
    <div
      {...(spotlight !== null && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      className={cn(
        "relative grid aspect-square grid-cols-9 [container-type:inline-size]",
        sizeClassName,
      )}
    >
      {NANPURE_CELL_INDICES.map((cellIndex) => {
        const value = board[cellIndex] ?? null;
        const { selected, sameUnitAsSelected, sameDigitAsSelected } =
          getNanpureCellSelectionRelation(board, selectedCellIndex, cellIndex);

        return (
          <NanpureCell
            key={cellIndex}
            cellIndex={cellIndex}
            value={value}
            clue={clues[cellIndex] !== null}
            notes={notes[cellIndex] ?? []}
            selectedValue={selectedValue}
            selected={selected}
            sameUnitAsSelected={sameUnitAsSelected}
            sameDigitAsSelected={sameDigitAsSelected}
            conflict={conflictCells.has(cellIndex)}
            mistake={mistakeCells.has(cellIndex)}
            disabled={interactionDisabled}
            cue={cueByCellIndex.get(cellIndex)}
            spotlit={spotlitCells.has(cellIndex)}
            onSelect={onSelectCell}
          />
        );
      })}
      <NanpureBoardLines rowCount={NANPURE_SIZE} columnCount={NANPURE_SIZE} />
      {/* 選んだ行と列の面に外枠が隠れないよう、マスの後に重ねる。 */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0",
          nanpureBoardOutlineClassName,
        )}
      />
      {spotlight?.units.map((unit) => (
        <NanpureUnitSpotlight key={`${unit.kind}:${unit.index}`} unit={unit} />
      ))}
    </div>
  );
}
