import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useRef,
  useState,
} from "react";
import { playPartStyles } from "@/components/play-part-styles";
import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { useTouchTap } from "@/components/touch-tap";
import type { GameProgress } from "@/games/play";
import { REFLECTION_DISPLAY_NAME } from "@/games/reflection/display-name";
import type { ReflectionLaserView } from "@/games/reflection/play/use-reflection-play";
import type { ReflectionBoard as ReflectionBoardState } from "@/games/reflection/puzzle/board";
import {
  isSameReflectionEntry,
  listReflectionEntries,
  type ReflectionClue,
  type ReflectionEntry,
} from "@/games/reflection/puzzle/laser";
import type { ReflectionSelection } from "@/games/reflection/session/session";
import {
  getReflectionBoardGridArea,
  getReflectionBoardOrigin,
  getReflectionCellFramePath,
  getReflectionCellRect,
  getReflectionFigureExtent,
  getReflectionFigureTracks,
  getReflectionFrameWidth,
  listReflectionFrameBars,
  listReflectionGridLines,
} from "@/games/reflection/ui/board/board-geometry";
import { ReflectionClearLight } from "@/games/reflection/ui/board/clear/ReflectionClearLight";
import {
  filterReflectionCues,
  type ReflectionCue,
} from "@/games/reflection/ui/board/cue";
import { ReflectionCell } from "@/games/reflection/ui/board/ReflectionBoard/ReflectionCell";
import { ReflectionClueButton } from "@/games/reflection/ui/board/ReflectionBoard/ReflectionClueButton";
import { ReflectionLaserBeam } from "@/games/reflection/ui/board/ReflectionBoard/ReflectionLaserBeam";
import { reflectionFrameClassName } from "@/games/reflection/ui/reflection-tone";

type ReflectionBoardProps = {
  board: ReflectionBoardState;
  clues: readonly ReflectionClue[];
  clueMatches: readonly boolean[];
  selection: ReflectionSelection | null;
  laser: ReflectionLaserView | null;
  interactionDisabled: boolean;
  progress: GameProgress;
  onSelectCell: (cellIndex: number) => void;
  onSelectClue: (entry: ReflectionEntry) => void;
  onRemovePiece: (cellIndex: number) => void;
  onClearAnimationComplete: () => void;
  cues?: readonly ReflectionCue[];
  visibleEntries?: readonly ReflectionEntry[];
  initialPiecesStill?: boolean;
};

type FocusPosition = { row: number; column: number };

const offsetByArrowKey: Readonly<
  Record<string, { rowOffset: number; columnOffset: number }>
> = {
  ArrowUp: { rowOffset: -1, columnOffset: 0 },
  ArrowDown: { rowOffset: 1, columnOffset: 0 },
  ArrowLeft: { rowOffset: 0, columnOffset: -1 },
  ArrowRight: { rowOffset: 0, columnOffset: 1 },
};

const removeKeys = new Set(["Backspace", "Delete"]);

function getCellFocusKey(cellIndex: number): string {
  return `cell:${cellIndex}`;
}

function getClueFocusKey({ side, index }: ReflectionEntry): string {
  return `clue:${side}:${index}`;
}

function getFocusKeyAt(
  size: number,
  { row, column }: FocusPosition,
): string | null {
  const last = size + 1;
  const onVerticalEdge = column === 0 || column === last;
  const onHorizontalEdge = row === 0 || row === last;
  if (onVerticalEdge && onHorizontalEdge) return null;
  if (row === 0) return getClueFocusKey({ side: "top", index: column - 1 });
  if (row === last) {
    return getClueFocusKey({ side: "bottom", index: column - 1 });
  }
  if (column === 0) return getClueFocusKey({ side: "left", index: row - 1 });
  if (column === last) {
    return getClueFocusKey({ side: "right", index: row - 1 });
  }
  return getCellFocusKey((row - 1) * size + (column - 1));
}

function getFocusPosition(size: number, key: string): FocusPosition {
  const [kind, first, second] = key.split(":");
  if (kind === "cell") {
    const cellIndex = Number(first);
    return {
      row: Math.floor(cellIndex / size) + 1,
      column: (cellIndex % size) + 1,
    };
  }
  const index = Number(second) + 1;
  switch (first) {
    case "top":
      return { row: 0, column: index };
    case "bottom":
      return { row: size + 1, column: index };
    case "left":
      return { row: index, column: 0 };
    default:
      return { row: index, column: size + 1 };
  }
}

function getLaserKey({ entry, trace }: ReflectionLaserView): string {
  const cells = trace.path.map(({ cellIndex }) => cellIndex).join(",");
  const exit = trace.exit ? getClueFocusKey(trace.exit) : trace.outcome;
  return `${getClueFocusKey(entry)}:${cells}:${exit}`;
}

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

export function ReflectionBoard({
  board,
  clues,
  clueMatches,
  selection,
  laser,
  interactionDisabled,
  progress,
  onSelectCell,
  onSelectClue,
  onRemovePiece,
  onClearAnimationComplete,
  cues = [],
  visibleEntries,
  initialPiecesStill = false,
}: ReflectionBoardProps) {
  const { size } = board;
  const [focusableKey, setFocusableKey] = useState(getCellFocusKey(0));
  const elementRefs = useRef(new Map<string, HTMLButtonElement>());
  // マスと外周ヒントは隣り合うので、続けて押したときの click の捨て方を共有する。
  const { getTapHandlers } = useTouchTap();
  const entries = listReflectionEntries(size);
  const extent = getReflectionFigureExtent(size);
  const tracks = getReflectionFigureTracks(size);
  const gridLines = listReflectionGridLines(size);
  const boardOrigin = getReflectionBoardOrigin();
  const frameWidth = getReflectionFrameWidth(size);
  const frameBars = listReflectionFrameBars(size);
  const selectedCellIndex =
    selection?.type === "cell" ? selection.cellIndex : null;

  // 灯ったマスに選んだマスと区切りが隠れず、光の線は隠さないよう、灯ったマスと光の線の間に描く。
  function isLit(cellIndex: number): boolean {
    return (
      laser?.trace.path.some((step) => step.cellIndex === cellIndex) ?? false
    );
  }

  const cellMarks = (
    <>
      {selectedCellIndex === null ||
      board.cells[selectedCellIndex] === null ? null : isLit(
          selectedCellIndex,
        ) ? (
        // 光が通ったマスを灯りで数えられるよう、縁だけを塗る。
        <path
          d={getReflectionCellFramePath(size, selectedCellIndex)}
          fillRule="evenodd"
          data-selection-mark=""
          className="fill-play-own"
        />
      ) : (
        <rect
          {...getReflectionCellRect(size, selectedCellIndex)}
          data-selection-mark=""
          className={playPartStyles.selectedFace}
        />
      )}
      <g>
        {gridLines.map(function renderGridLine(line) {
          return (
            <line
              key={`${line.x1},${line.y1}`}
              {...line}
              className={playPartStyles.rule}
            />
          );
        })}
      </g>
    </>
  );

  const handleElementChange = useCallback(
    (key: string, element: HTMLButtonElement | null) => {
      if (element) {
        elementRefs.current.set(key, element);
      } else {
        elementRefs.current.delete(key);
      }
    },
    [],
  );

  function moveFocus(rowOffset: number, columnOffset: number): void {
    const { row, column } = getFocusPosition(size, focusableKey);
    const next = getFocusKeyAt(size, {
      row: Math.min(size + 1, Math.max(0, row + rowOffset)),
      column: Math.min(size + 1, Math.max(0, column + columnOffset)),
    });
    const element = next === null ? undefined : elementRefs.current.get(next);
    if (next === null || element === undefined) return;
    setFocusableKey(next);
    element.focus();
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    if (interactionDisabled || hasModifierKey(event)) return;

    const offset = offsetByArrowKey[event.key];
    if (offset) {
      event.preventDefault();
      moveFocus(offset.rowOffset, offset.columnOffset);
      return;
    }

    if (removeKeys.has(event.key) && focusableKey.startsWith("cell:")) {
      event.preventDefault();
      onRemovePiece(Number(focusableKey.slice("cell:".length)));
    }
  }

  return (
    <div
      {...(cues.some((cue) => cue.kind === "spotlight") && {
        [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "",
      })}
      className="relative isolate grid size-full [container-type:inline-size]"
      style={
        {
          gridTemplateColumns: tracks,
          gridTemplateRows: tracks,
          "--reflection-unit": `calc(100cqw / ${extent})`,
        } as CSSProperties
      }
      onKeyDown={handleKeyDown}
    >
      {/* 光路がピースの形を隠さないよう、ピースを描く層を分ける。 */}
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${extent} ${extent}`}
        className="pointer-events-none absolute inset-0 z-1 size-full"
      >
        <rect
          x={boardOrigin.x - frameWidth}
          y={boardOrigin.y - frameWidth}
          width={size + frameWidth * 2}
          height={size + frameWidth * 2}
          className={playPartStyles.board}
        />
        <g className={reflectionFrameClassName}>
          {frameBars.map(function renderFrameBar(bar) {
            return <rect key={`${bar.x},${bar.y},${bar.width}`} {...bar} />;
          })}
        </g>
        {laser ? (
          <ReflectionLaserBeam
            // 光路が変わるたびに、光を入れた所から描き直す。
            key={getLaserKey(laser)}
            size={size}
            entry={laser.entry}
            trace={laser.trace}
          >
            {progress === "playing" ? cellMarks : null}
          </ReflectionLaserBeam>
        ) : null}
        {progress === "playing" ? (
          laser ? null : (
            cellMarks
          )
        ) : (
          <ReflectionClearLight
            board={board}
            active={progress === "clearing"}
            onComplete={onClearAnimationComplete}
          >
            {cellMarks}
          </ReflectionClearLight>
        )}
      </svg>
      <div
        role="group"
        aria-label={`${REFLECTION_DISPLAY_NAME}盤面`}
        className="relative z-2 grid"
        style={{
          ...getReflectionBoardGridArea(size),
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
        }}
      >
        {board.cells.map(function renderCell(cell, cellIndex) {
          const focusKey = getCellFocusKey(cellIndex);
          return (
            <ReflectionCell
              key={focusKey}
              size={size}
              cellIndex={cellIndex}
              cell={cell}
              selected={selectedCellIndex === cellIndex}
              disabled={interactionDisabled}
              focusable={focusKey === focusableKey}
              focusKey={focusKey}
              onElementChange={handleElementChange}
              selectHandlers={getTapHandlers(() => onSelectCell(cellIndex))}
              onFocus={setFocusableKey}
              cues={filterReflectionCues(cues, { type: "cell", cellIndex })}
              initialPieceStill={initialPiecesStill}
            />
          );
        })}
      </div>
      {entries.map(function renderClue(entry, clueIndex) {
        const clue = clues[clueIndex];
        const focusKey = getClueFocusKey(entry);
        const visible =
          visibleEntries === undefined ||
          visibleEntries.some((shown) => isSameReflectionEntry(shown, entry));
        return clue && visible ? (
          <ReflectionClueButton
            key={focusKey}
            size={size}
            entry={entry}
            clue={clue}
            laserPathShown={
              laser !== null && isSameReflectionEntry(laser.entry, entry)
            }
            matched={clueMatches[clueIndex] ?? false}
            laserResult={
              laser !== null && isSameReflectionEntry(laser.entry, entry)
                ? laser.trace
                : null
            }
            disabled={interactionDisabled}
            focusable={focusKey === focusableKey}
            focusKey={focusKey}
            onElementChange={handleElementChange}
            selectHandlers={getTapHandlers(() => onSelectClue(entry))}
            onFocus={setFocusableKey}
            cues={filterReflectionCues(cues, { type: "clue", entry })}
          />
        ) : null;
      })}
    </div>
  );
}
