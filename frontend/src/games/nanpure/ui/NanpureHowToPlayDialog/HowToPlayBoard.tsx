import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import {
  getNanpureColumnIndex,
  getNanpureRowIndex,
  type NanpureBoard,
} from "@/games/nanpure/puzzle/board";
import type { NanpureNotes } from "@/games/nanpure/session/session";
import { getNanpureCellAccessibleName } from "@/games/nanpure/ui/board/cell-accessible-name";
import { NanpureBoardLines } from "@/games/nanpure/ui/board/NanpureBoardLines";
import { NanpureCellNotes } from "@/games/nanpure/ui/board/NanpureCellNotes";
import {
  getNanpureCellSelectionRelation,
  getNanpureCellToneClassName,
  nanpureBoardFaceClassName,
  nanpureCellFocusClassName,
  nanpureFigureOutlineClassName,
} from "@/games/nanpure/ui/board/nanpure-cell-tone";
import {
  listNanpureExampleCellIndices,
  type NanpureExampleRegion,
} from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";
import { nanpurePressHintPlacement } from "@/games/nanpure/ui/NanpureHowToPlayDialog/press-hint-placement";
import { cn } from "@/lib/utils";

type HowToPlayBoardProps = {
  region: NanpureExampleRegion;
  board: NanpureBoard;
  clues: NanpureBoard;
  notes: NanpureNotes;
  selectedCellIndex: number | null;
  conflictCellIndices: readonly number[];
  mistakeCellIndices: readonly number[];
  hintedCellIndex?: number | null;
  onSelectCell?: (cellIndex: number) => void;
};

/** 本番の盤面と数字の大きさの比を近づける。 */
const digitSizeClassName = "text-[calc(var(--nanpure-figure-cell)*0.6)]";

export function HowToPlayBoard({
  region,
  board,
  clues,
  notes,
  selectedCellIndex,
  conflictCellIndices,
  mistakeCellIndices,
  hintedCellIndex = null,
  onSelectCell,
}: HowToPlayBoardProps) {
  const cellIndices = listNanpureExampleCellIndices(region);
  const lastRow = region.row + region.rowCount - 1;
  const lastColumn = region.column + region.columnCount - 1;
  const conflictCells = new Set(conflictCellIndices);
  const mistakeCells = new Set(mistakeCellIndices);
  const selectedValue =
    selectedCellIndex === null ? null : (board[selectedCellIndex] ?? null);
  const interactive = onSelectCell !== undefined;

  return (
    <span
      aria-hidden={interactive ? undefined : true}
      role={interactive ? "group" : undefined}
      data-nanpure-example-board=""
      className={cn(
        // フォーカスの重なり順を図の中に閉じ、送られて上に留まるタブの列より前に出さない。
        "relative isolate inline-grid shrink-0",
        nanpureBoardFaceClassName,
        nanpureFigureOutlineClassName,
      )}
      style={{
        gridTemplateColumns: `repeat(${region.columnCount}, var(--nanpure-figure-cell))`,
      }}
    >
      {cellIndices.map((cellIndex) => {
        const row = getNanpureRowIndex(cellIndex);
        const column = getNanpureColumnIndex(cellIndex);
        const value = board[cellIndex] ?? null;
        const clue = clues[cellIndex] !== null;
        const cellNotes = notes[cellIndex] ?? [];
        const relation = getNanpureCellSelectionRelation(
          board,
          selectedCellIndex,
          cellIndex,
        );
        const conflict = conflictCells.has(cellIndex);
        const mistake = mistakeCells.has(cellIndex);
        const className = cn(
          "relative flex aspect-square items-center justify-center font-sans leading-none outline-none transition-colors",
          digitSizeClassName,
          // 指が図の外へはみ出すので盤面では切り抜かず、角のマスの塗りを盤面の角に合わせる。
          row === region.row && column === region.column && "rounded-tl-lg",
          row === region.row && column === lastColumn && "rounded-tr-lg",
          row === lastRow && column === region.column && "rounded-bl-lg",
          row === lastRow && column === lastColumn && "rounded-br-lg",
          getNanpureCellToneClassName({
            ...relation,
            value,
            clue,
            mistake,
            conflict,
          }),
          interactive && nanpureCellFocusClassName,
        );
        const content = (
          <>
            {value !== null ? (
              <span
                data-nanpure-digit={clue ? "clue" : "entered"}
                data-nanpure-mistake={mistake || undefined}
              >
                {value}
              </span>
            ) : (
              <NanpureCellNotes
                notes={cellNotes}
                selectedValue={selectedValue}
                size="figure"
              />
            )}
            {hintedCellIndex === cellIndex ? (
              <HowToPlayPressHint {...nanpurePressHintPlacement} />
            ) : null}
          </>
        );
        if (!interactive) {
          return (
            <span key={cellIndex} className={className}>
              {content}
            </span>
          );
        }
        return (
          <button
            key={cellIndex}
            type="button"
            aria-label={getNanpureCellAccessibleName({
              row: row - region.row + 1,
              column: column - region.column + 1,
              value,
              clue,
              notes: cellNotes,
              conflict,
              mistake,
            })}
            aria-pressed={relation.selected}
            aria-invalid={conflict || mistake || undefined}
            className={className}
            onClick={() => onSelectCell(cellIndex)}
          >
            {content}
          </button>
        );
      })}
      <NanpureBoardLines
        firstRow={region.row}
        firstColumn={region.column}
        rowCount={region.rowCount}
        columnCount={region.columnCount}
      />
    </span>
  );
}
