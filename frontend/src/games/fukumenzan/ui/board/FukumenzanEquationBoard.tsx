import type { CSSProperties, ReactNode } from "react";

import {
  playLargeDigitClassNames,
  playPartStyles,
} from "@/components/play-part-styles";
import type { FukumenzanSelection } from "@/games/fukumenzan/play/fukumenzan-play-state";
import type { FukumenzanProblem } from "@/games/fukumenzan/problem/problem";
import type { FukumenzanPuzzleState } from "@/games/fukumenzan/puzzle/state";
import {
  type FukumenzanEquationCell,
  getFukumenzanColumnCount,
  getFukumenzanRowCount,
  getFukumenzanTileMetrics,
  listFukumenzanLetterCells,
} from "@/games/fukumenzan/ui/board/equation-grid";
import { FukumenzanCandidateMarks } from "@/games/fukumenzan/ui/board/FukumenzanCandidateMarks";
import { EquationBackdrop } from "@/games/fukumenzan/ui/board/FukumenzanEquationBoard/EquationBackdrop";
import { MiscalculationLines } from "@/games/fukumenzan/ui/board/FukumenzanEquationBoard/MiscalculationLines";
import {
  type FukumenzanCardDrag,
  type FukumenzanInputHandlers,
  fukumenzanDropTargetAttributes,
} from "@/games/fukumenzan/ui/board/use-fukumenzan-input";
import { cn } from "@/lib/utils";

type FukumenzanEquationBoardProps = {
  problem: FukumenzanProblem;
  letters: readonly string[];
  puzzleState: FukumenzanPuzzleState;
  leadingZeroLetters: readonly number[];
  miscalculatedColumns: readonly number[];
  selection: FukumenzanSelection;
  drag: FukumenzanCardDrag | null;
  interactionDisabled: boolean;
  getLetterHandlers: (letter: number) => FukumenzanInputHandlers;
  hint?: { letter: number; content: ReactNode } | null;
  scrollLock?: "all-letters" | "placed-letters";
  renderTileCue?: (tile: {
    letter: number;
    place: number;
    last: boolean;
  }) => ReactNode;
  spotlighting?: boolean;
};

/** 濃くした選択の面に沈まないよう、`play-wrong` より暗くする。 */
export const WRONG_ON_SELECTED_COLOR =
  "color-mix(in oklab, var(--play-wrong) 75%, black)";

const CENTER_CLASS_NAME = "top-[calc(50%+2*var(--fukumenzan-px))]";

export function FukumenzanEquationBoard({
  problem,
  letters,
  puzzleState,
  leadingZeroLetters,
  miscalculatedColumns,
  selection,
  drag,
  interactionDisabled,
  getLetterHandlers,
  hint = null,
  scrollLock = "all-letters",
  renderTileCue,
  spotlighting = false,
}: FukumenzanEquationBoardProps) {
  const { addends, result } = problem;
  const columnCount = getFukumenzanColumnCount(problem);
  const rowCount = getFukumenzanRowCount(problem);
  const { height: tileHeight, digitSize } = getFukumenzanTileMetrics(problem);
  const letterCells = listFukumenzanLetterCells(problem);

  let hintShown = false;
  const lastCellOfLetter = new Map(
    letterCells.map((cell) => [cell.letterText, cellKey(cell)]),
  );
  const highlightedLetter =
    drag?.overLetter ??
    (selection?.kind === "letter" ? selection.letter : null);

  const highlightedCells = letterCells.filter(
    ({ letterText }) => letters.indexOf(letterText) === highlightedLetter,
  );
  const leadingZeroCells = [...addends, result].flatMap((word, row) => {
    const letter = letters.indexOf(word.slice(0, 1));
    return word.length > 1 && leadingZeroLetters.includes(letter)
      ? [{ row, column: columnCount - word.length }]
      : [];
  });
  const miscalculatedBoardColumns = miscalculatedColumns.map(
    (place) => columnCount - 1 - place,
  );
  const leadingZeroCellKeys = new Set(leadingZeroCells.map(cellKey));

  function getDigitClassName(cell: FukumenzanEquationCell, letter: number) {
    if (leadingZeroCellKeys.has(cellKey(cell))) {
      return playPartStyles.onFilledFace;
    }
    if (miscalculatedBoardColumns.includes(cell.column)) {
      return letter === highlightedLetter
        ? [playPartStyles.wrong, "text-(--fukumenzan-wrong-on-selected)"]
        : playPartStyles.wrong;
    }
    return playPartStyles.own;
  }

  function renderTile(
    letterText: string,
    key: string,
    cell: FukumenzanEquationCell,
    place: number,
  ) {
    const style: CSSProperties = {
      gridRow: cell.row + 1,
      gridColumn: cell.column + 1,
    };
    const letter = letters.indexOf(letterText);
    const placed = puzzleState.placedDigits[letter] ?? null;
    const handlers = getLetterHandlers(letter);
    const candidates =
      placed === null ? (puzzleState.candidateDigits[letter] ?? []) : [];
    const hinted = !hintShown && hint?.letter === letter;
    hintShown ||= hinted;
    return (
      <button
        key={key}
        type="button"
        {...fukumenzanDropTargetAttributes.letter(letter)}
        aria-label={
          placed !== null
            ? `${letterText} に ${placed}`
            : candidates.length > 0
              ? `${letterText}（候補 ${candidates.join(" ")}）`
              : letterText
        }
        aria-pressed={highlightedLetter === letter}
        aria-disabled={interactionDisabled}
        className={cn(
          "relative select-none rounded-md [-webkit-touch-callout:none] [container-type:size]",
          letter === highlightedLetter &&
            "[--play-own-color:var(--play-own-on-selected)]",
          scrollLock === "placed-letters" && placed === null
            ? "touch-manipulation"
            : "touch-none",
          "outline-none focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid",
        )}
        style={style}
        {...handlers}
      >
        {placed === null ? (
          <span
            className={cn(
              "absolute inset-x-0 flex h-0 items-center justify-center",
              candidates.length > 0
                ? "top-[34%] text-[length:calc(0.76*var(--fukumenzan-digit-size))]"
                : [
                    CENTER_CLASS_NAME,
                    "text-[length:calc(0.95*var(--fukumenzan-digit-size))]",
                  ],
              playPartStyles.given,
              playLargeDigitClassNames.given,
            )}
          >
            {letterText}
          </span>
        ) : (
          <>
            <span
              className={cn(
                "absolute inset-x-0 flex h-0 items-center justify-center text-[length:var(--fukumenzan-digit-size)]",
                CENTER_CLASS_NAME,
                getDigitClassName(cell, letter),
                playLargeDigitClassNames.own,
                drag !== null && drag.fromLetter === letter && "opacity-35",
              )}
            >
              {placed}
            </span>
            <span
              aria-hidden="true"
              data-clear="vanish"
              className={cn(
                "group-data-cleared/clear:opacity-0",
                // マスが低い画面でも、残した文字を読める大きさに保つ。
                "absolute top-[calc(50%-0.6*var(--fukumenzan-digit-size))] left-[max(0.7em,calc(50%-0.62*var(--fukumenzan-digit-size)))] flex size-0 items-center justify-center text-[length:max(13*var(--fukumenzan-px),min(0.8125rem,27cqh))]",
                leadingZeroCellKeys.has(cellKey(cell))
                  ? playPartStyles.onFilledFace
                  : playPartStyles.given,
              )}
            >
              {letterText}
            </span>
          </>
        )}
        {candidates.length > 0 && (
          <FukumenzanCandidateMarks
            candidates={candidates}
            usedDigits={puzzleState.placedDigits}
          />
        )}
        {hinted && hint.content}
        {renderTileCue?.({
          letter,
          place,
          last: lastCellOfLetter.get(letterText) === cellKey(cell),
        })}
      </button>
    );
  }

  function renderWord(word: string, row: number) {
    return [...word].map((letterText, index) =>
      renderTile(
        letterText,
        `${row}-${index}`,
        { row, column: columnCount - word.length + index },
        word.length - 1 - index,
      ),
    );
  }

  return (
    <div
      role="group"
      aria-label="式"
      className="relative grid size-full"
      style={
        {
          "--fukumenzan-wrong-on-selected": WRONG_ON_SELECTED_COLOR,
          "--fukumenzan-px": `calc(100cqh / ${tileHeight})`,
          "--fukumenzan-digit-size": `calc(${digitSize} * var(--fukumenzan-px))`,
          gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rowCount}, minmax(0, 1fr))`,
        } as CSSProperties
      }
    >
      <EquationBackdrop
        rowCount={rowCount}
        columnCount={columnCount}
        tileHeight={tileHeight}
        selectedCells={highlightedCells}
        leadingZeroCells={leadingZeroCells}
        spotlighting={spotlighting}
      />
      {addends.flatMap((addend, row) => renderWord(addend, row))}
      <span
        aria-hidden="true"
        className="relative [container-type:size]"
        style={{ gridRow: addends.length, gridColumn: 1 }}
      >
        <span
          className={cn(
            "absolute inset-x-0 top-[calc(50%-2*var(--fukumenzan-px))] flex h-0 items-center justify-center text-[length:calc(0.9*var(--fukumenzan-digit-size))]",
            playPartStyles.given,
            playLargeDigitClassNames.given,
          )}
        >
          +
        </span>
      </span>
      {renderWord(result, addends.length)}
      <MiscalculationLines
        columnCount={columnCount}
        boardHeight={tileHeight * rowCount}
        miscalculatedColumns={miscalculatedBoardColumns}
      />
    </div>
  );
}

function cellKey({ row, column }: FukumenzanEquationCell): string {
  return `${row}:${column}`;
}
