import type { ReactNode, PointerEvent as ReactPointerEvent } from "react";
import { useRef } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { TutorialCue } from "@/components/TutorialCue";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import type { MinesweeperVisibleCell } from "@/games/minesweeper/session/session";
import type { MinesweeperCellCue } from "@/games/minesweeper/ui/board/cell-cue";
import { MinesweeperCellFace } from "@/games/minesweeper/ui/board/MinesweeperCellFace";
import { minesweeperNumberClassNames } from "@/games/minesweeper/ui/board/minesweeper-tone";
import { cn } from "@/lib/utils";

const LONG_PRESS_DELAY_MS = 450;
const HIDDEN_CELL_PRESS_FEEDBACK_MOTION_CLASS_NAME =
  "transition-colors duration-75";

const cueOutlinePlacementClassName = "pointer-events-none absolute inset-[2px]";

type MinesweeperCellProps = {
  cellIndex: number;
  view: MinesweeperVisibleCell;
  disabled: boolean;
  cue?: MinesweeperCellCue;
  spotlit?: boolean;
  // 渡す側は操作を妨げないようにpointer-events-noneで描く。
  overlay?: ReactNode;
  onPress: (cellIndex: number) => void;
  onFlagPress: (cellIndex: number) => void;
};

function getAccessibleName(
  cellIndex: number,
  view: MinesweeperVisibleCell,
): string {
  const position = `マス ${cellIndex + 1}`;
  if (view.state === "flagged") {
    return `${position} 旗`;
  }
  if (view.state === "revealed") {
    return view.adjacentMineCount === 0
      ? `${position} 開示済み 空白`
      : `${position} 開示済み ${view.adjacentMineCount}`;
  }
  if (view.state === "mine") {
    return `${position} 地雷`;
  }
  if (view.state === "steppedMine") {
    return `${position} 踏んだ地雷`;
  }
  return `${position} 未開示`;
}

function getCellClassName(view: MinesweeperVisibleCell): string {
  return cn(
    "relative flex aspect-square min-h-0 min-w-0 touch-manipulation select-none items-center justify-center font-sans text-[length:calc(var(--minesweeper-cell-size)*0.56)] leading-none outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none",
    view.state === "hidden" && [
      HIDDEN_CELL_PRESS_FEEDBACK_MOTION_CLASS_NAME,
      "active:bg-play-line/25",
    ],
    view.state === "revealed" &&
      (view.settled
        ? playPartStyles.done
        : [
            "font-semibold",
            minesweeperNumberClassNames[view.adjacentMineCount],
          ]),
  );
}

export function MinesweeperCell({
  cellIndex,
  view,
  disabled,
  cue,
  spotlit = false,
  overlay,
  onPress,
  onFlagPress,
}: MinesweeperCellProps) {
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);

  function clearLongPressTimer(): void {
    if (longPressTimerRef.current !== null) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }

  function handlePointerDown(
    event: ReactPointerEvent<HTMLButtonElement>,
  ): void {
    if (disabled) {
      return;
    }

    longPressTriggeredRef.current = false;
    clearLongPressTimer();
    if (event.button !== 0) {
      return;
    }
    longPressTimerRef.current = setTimeout(function handleLongPress() {
      longPressTriggeredRef.current = true;
      onFlagPress(cellIndex);
      longPressTimerRef.current = null;
    }, LONG_PRESS_DELAY_MS);
  }

  function handlePointerEnd(): void {
    clearLongPressTimer();
  }

  function handleClick(): void {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    onPress(cellIndex);
  }

  function handleContextMenu(event: React.MouseEvent<HTMLButtonElement>): void {
    event.preventDefault();
    if (disabled || longPressTriggeredRef.current) {
      return;
    }
    clearLongPressTimer();
    longPressTriggeredRef.current = true;
    onFlagPress(cellIndex);
  }

  return (
    <button
      type="button"
      aria-label={getAccessibleName(cellIndex, view)}
      disabled={disabled}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onPointerLeave={handlePointerEnd}
      data-cell-index={cellIndex}
      data-cell-state={view.state}
      className={getCellClassName(view)}
    >
      <MinesweeperCellFace view={view} />
      {}
      <TutorialSpotlight active={spotlit} className="inset-0" />
      {cue?.kind === "fitted" && (
        <span
          aria-hidden="true"
          data-cell-cue={cue.kind}
          className={cueOutlinePlacementClassName}
        >
          <TutorialCue kind="acknowledgement" id={cue.id} />
        </span>
      )}
      {(cue?.kind === "hint" || cue?.kind === "recall") && (
        <span
          aria-hidden="true"
          data-cell-cue="hint"
          className={cueOutlinePlacementClassName}
        >
          <TutorialCue
            kind="mark"
            recallId={cue.kind === "recall" ? cue.id : null}
          />
          {cue.pointed && (
            // 下のマスに決め手の数字があることが多いので、指はマスの中を指し、下のマスに掛からないよう上げる。
            <span className="absolute inset-0 -translate-y-3">
              <TutorialCue
                kind="pointer"
                placement="center"
                outlined={false}
                recallId={cue.kind === "recall" ? cue.id : null}
              />
            </span>
          )}
        </span>
      )}
      {overlay}
    </button>
  );
}
