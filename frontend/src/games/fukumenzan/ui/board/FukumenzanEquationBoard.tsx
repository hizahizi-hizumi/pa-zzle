import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
} from "react";

import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import type { FukumenzanSelection } from "@/games/fukumenzan/play/fukumenzan-play-state";
import type { FukumenzanProblem } from "@/games/fukumenzan/problem/problem";
import type { FukumenzanPuzzleState } from "@/games/fukumenzan/puzzle/state";
import { FukumenzanCandidateMarks } from "@/games/fukumenzan/ui/board/FukumenzanCandidateMarks";
import { FukumenzanCardFace } from "@/games/fukumenzan/ui/board/FukumenzanCardFace";
import {
  type FukumenzanCardDrag,
  type FukumenzanInputHandlers,
  fukumenzanDropTargetAttributes,
} from "@/games/fukumenzan/ui/board/use-fukumenzan-input";
import { fukumenzanToneClassNames } from "@/games/fukumenzan/ui/fukumenzan-tone";
import { MOTION_EASING, playAnimations } from "@/lib/motion";
import { cn } from "@/lib/utils";

type FukumenzanEquationBoardProps = {
  problem: FukumenzanProblem;
  letters: readonly string[];
  puzzleState: FukumenzanPuzzleState;
  leadingZeroLetters: readonly number[];
  miscalculatedColumns: readonly number[];
  selection: FukumenzanSelection;
  drag: FukumenzanCardDrag | null;
  clearing: boolean;
  interactionDisabled: boolean;
  getLetterHandlers: (letter: number) => FukumenzanInputHandlers;
  onClearAnimationComplete: () => void;
  hint?: { letter: number; content: ReactNode } | null;
  scrollLock?: "all-letters" | "placed-letters";
  renderTileCue?: (tile: {
    letter: number;
    place: number;
    last: boolean;
    result: boolean;
  }) => ReactNode;
  framedLetters?: readonly number[];
  spotlighting?: boolean;
};

export const CLEAR_STEP_MS = 110;
export const CLEAR_HOP_MS = 360;
const CLEAR_HOLD_MS = 450;
const CLEAR_REDUCED_MOTION_HOLD_MS = 700;

export function FukumenzanEquationBoard({
  problem,
  letters,
  puzzleState,
  leadingZeroLetters,
  miscalculatedColumns,
  selection,
  drag,
  clearing,
  interactionDisabled,
  getLetterHandlers,
  onClearAnimationComplete,
  hint = null,
  scrollLock = "all-letters",
  renderTileCue,
  framedLetters = [],
  spotlighting = false,
}: FukumenzanEquationBoardProps) {
  const { addends, result } = problem;
  const columnCount = result.length + 1;
  const rowCount = addends.length + 1;
  const resultTileRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const completeClearAnimation = useEffectEvent(onClearAnimationComplete);

  useEffect(() => {
    if (!clearing) {
      return;
    }
    return playAnimations({
      animate() {
        return resultTileRefs.current
          .slice(0, result.length)
          .toReversed()
          .flatMap((tile, place) =>
            typeof tile?.animate === "function"
              ? [
                  tile.animate(
                    [
                      { transform: "translateY(0)" },
                      { transform: "translateY(-14%)" },
                      { transform: "translateY(0)" },
                    ],
                    {
                      duration: CLEAR_HOP_MS,
                      delay: place * CLEAR_STEP_MS,
                      easing: MOTION_EASING.celebrate,
                    },
                  ),
                ]
              : [],
          );
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: completeClearAnimation,
    });
  }, [clearing, result.length]);

  let hintShown = false;
  const lastCellOfLetter = new Map(
    listLetterCells(addends, result, columnCount).map(
      ({ letterText, row, column }) => [letterText, cellKey(row, column)],
    ),
  );
  const highlightedLetter =
    drag?.overLetter ??
    (selection?.kind === "letter" ? selection.letter : null);

  const highlightedCells = new Set(
    highlightedLetter === null
      ? []
      : listLetterCells(addends, result, columnCount)
          .filter(
            ({ letterText }) =>
              letters.indexOf(letterText) === highlightedLetter,
          )
          .map(({ row, column }) => cellKey(row, column)),
  );
  const connectedFrameCells =
    highlightedLetter !== null && framedLetters.includes(highlightedLetter)
      ? new Set<string>()
      : highlightedCells;

  function renderTile(
    letterText: string,
    key: string,
    cell: { row: number; column: number },
    place: number,
    resultPlace: number | null,
    leading: boolean,
  ) {
    const style: CSSProperties = {
      gridRow: cell.row + 1,
      gridColumn: cell.column + 1,
    };
    const letter = letters.indexOf(letterText);
    const placed = puzzleState.placedDigits[letter] ?? null;
    const handlers = getLetterHandlers(letter);
    const underlined =
      resultPlace !== null && miscalculatedColumns.includes(resultPlace);
    const candidates =
      placed === null ? (puzzleState.candidateDigits[letter] ?? []) : [];
    const hinted = !hintShown && hint?.letter === letter;
    hintShown ||= hinted;
    return (
      <button
        key={key}
        type="button"
        ref={
          resultPlace === null
            ? undefined
            : (element) => {
                resultTileRefs.current[result.length - 1 - resultPlace] =
                  element;
              }
        }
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
          "relative flex select-none items-center justify-center p-[6%] [-webkit-touch-callout:none] [container-type:size]",
          scrollLock === "placed-letters" && placed === null
            ? "touch-manipulation"
            : "touch-none",
          "rounded-[18%] outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid",
        )}
        style={style}
        {...handlers}
      >
        {placed === null ? (
          <span
            className={cn(
              "font-sans font-semibold leading-none",
              candidates.length > 0
                ? "absolute inset-x-0 top-[4%] z-[1] flex h-[50%] items-center justify-center [font-size:42cqh]"
                : "[font-size:58cqh]",
              fukumenzanToneClassNames.ink,
            )}
          >
            {letterText}
          </span>
        ) : (
          <FukumenzanCardFace
            digit={placed}
            noticed={leading && leadingZeroLetters.includes(letter)}
            lifted={drag !== null && drag.fromLetter === letter}
          />
        )}
        {highlightedLetter === letter && (
          <SelectionFrame cell={cell} highlightedCells={connectedFrameCells} />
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
          last:
            lastCellOfLetter.get(letterText) === cellKey(cell.row, cell.column),
          result: resultPlace !== null,
        })}
        {underlined && (
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-x-[10%] h-[8%] rounded-full",
              fukumenzanToneClassNames.noticeLine,
            )}
            style={{ bottom: `-${NOTICE_LINE_OVERHANG_PERCENT}%` }}
          />
        )}
      </button>
    );
  }

  function renderWord(word: string, row: number, resultRow: boolean) {
    return [...word].map((letterText, index) =>
      renderTile(
        letterText,
        `${row}-${index}`,
        { row, column: columnCount - word.length + index },
        word.length - 1 - index,
        resultRow ? word.length - 1 - index : null,
        index === 0 && word.length > 1,
      ),
    );
  }

  return (
    <div
      role="group"
      aria-label="式"
      className="relative grid"
      style={{
        ["--fukumenzan-tile" as string]: `min(calc(100cqw / ${columnCount}), calc((100cqh - 1rem) / ${rowCount}), 6rem)`,
        gridTemplateColumns: `repeat(${columnCount}, var(--fukumenzan-tile))`,
        gridTemplateRows: `repeat(${addends.length}, var(--fukumenzan-tile)) 1rem var(--fukumenzan-tile)`,
      }}
    >
      {addends.flatMap((addend, row) => renderWord(addend, row, false))}
      <span
        aria-hidden="true"
        className={cn(
          "flex items-center justify-center font-sans font-semibold leading-none text-[calc(var(--fukumenzan-tile)*0.6)]",
          fukumenzanToneClassNames.ink,
        )}
        style={{ gridRow: addends.length, gridColumn: 1 }}
      >
        +
      </span>
      <span
        aria-hidden="true"
        className={cn("h-0.5 self-center", fukumenzanToneClassNames.inkLine)}
        style={{ gridRow: addends.length + 1, gridColumn: "1 / -1" }}
      />
      {renderWord(result, addends.length + 1, true)}
      {spotlighting && (
        // 計算違いの赤い線は答えのマスの下へはみ出すので、覆いから抜く範囲もその分だけ下へ広げる。
        <span
          aria-hidden="true"
          {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
          className="pointer-events-none absolute inset-x-0 top-0"
          style={{
            bottom: `calc(var(--fukumenzan-tile) * -${NOTICE_LINE_OVERHANG_PERCENT} / 100)`,
          }}
        />
      )}
    </div>
  );
}

function cellKey(row: number, column: number): string {
  return `${row}:${column}`;
}

function listLetterCells(
  addends: readonly string[],
  result: string,
  columnCount: number,
): { letterText: string; row: number; column: number }[] {
  return [...addends, result].flatMap((word, wordIndex) => {
    const row = wordIndex === addends.length ? wordIndex + 1 : wordIndex;
    return [...word].map((letterText, index) => ({
      letterText,
      row,
      column: columnCount - word.length + index,
    }));
  });
}

const NOTICE_LINE_OVERHANG_PERCENT = 4;

const FRAME_WIDTH = "3px";
const FRAME_RADIUS = "18%";

function SelectionFrame({
  cell: { row, column },
  highlightedCells,
}: {
  cell: { row: number; column: number };
  highlightedCells: ReadonlySet<string>;
}) {
  function continues(rowOffset: number, columnOffset: number): boolean {
    return highlightedCells.has(
      cellKey(row + rowOffset, column + columnOffset),
    );
  }
  const top = !continues(-1, 0);
  const bottom = !continues(1, 0);
  const left = !continues(0, -1);
  const right = !continues(0, 1);
  const innerCorners = [
    { at: "top-0 left-0", shown: !top && !left && !continues(-1, -1) },
    { at: "top-0 right-0", shown: !top && !right && !continues(-1, 1) },
    { at: "bottom-0 left-0", shown: !bottom && !left && !continues(1, -1) },
    { at: "bottom-0 right-0", shown: !bottom && !right && !continues(1, 1) },
  ];
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 border-solid",
          fukumenzanToneClassNames.selectionFrame,
        )}
        style={{
          borderTopWidth: top ? FRAME_WIDTH : 0,
          borderBottomWidth: bottom ? FRAME_WIDTH : 0,
          borderLeftWidth: left ? FRAME_WIDTH : 0,
          borderRightWidth: right ? FRAME_WIDTH : 0,
          borderTopLeftRadius: top && left ? FRAME_RADIUS : 0,
          borderTopRightRadius: top && right ? FRAME_RADIUS : 0,
          borderBottomLeftRadius: bottom && left ? FRAME_RADIUS : 0,
          borderBottomRightRadius: bottom && right ? FRAME_RADIUS : 0,
        }}
      />
      {innerCorners
        .filter(({ shown }) => shown)
        .map(({ at }) => (
          <span
            key={at}
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute size-[3px]",
              at,
              fukumenzanToneClassNames.selectionFill,
            )}
          />
        ))}
    </>
  );
}
