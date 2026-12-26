import { useCallback } from "react";

import { useCellSecondaryClick } from "@/components/cell-secondary-click";
import { playPartStyles } from "@/components/play-part-styles";
import { TutorialCue } from "@/components/TutorialCue";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import { getTakuzuCellPosition } from "@/games/takuzu/puzzle/board";
import type { TakuzuCycleDirection } from "@/games/takuzu/puzzle/transitions";
import type { TakuzuCellView } from "@/games/takuzu/session/session";
import { takuzuCellSurfaceClassName } from "@/games/takuzu/ui/board/board-surface-style";
import { getTakuzuCellAccessibleName } from "@/games/takuzu/ui/board/cell-accessible-name";
import {
  takuzuCellButtonClassName,
  takuzuFocusFrameClassName,
} from "@/games/takuzu/ui/board/cell-button-style";
import type { TakuzuCellCue } from "@/games/takuzu/ui/board/cell-cue";
import { TakuzuCellFace } from "@/games/takuzu/ui/board/TakuzuCellFace";
import { getTerminalBoardPaddingInCell } from "@/games/takuzu/ui/board/terminal-geometry";
import {
  runViolationCellClassName,
  runViolationDigitClassName,
  violatedCellPressClassName,
} from "@/games/takuzu/ui/board/violation-mark-style";
import {
  violationDigitTimingClassName,
  violationMarkTimingClassName,
} from "@/games/takuzu/ui/board/violation-mark-timing";
import { cn } from "@/lib/utils";

type TakuzuCellProps = {
  size: number;
  cellIndex: number;
  view: TakuzuCellView;
  lineViolationNames: readonly string[];
  disabled: boolean;
  cue: TakuzuCellCue | undefined;
  spotlit: boolean;
  focusable: boolean;
  onElementChange: (
    cellIndex: number,
    element: HTMLButtonElement | null,
  ) => void;
  onCycle: (cellIndex: number, direction: TakuzuCycleDirection) => void;
  onFocus: (cellIndex: number) => void;
};

/** 印と応えの線は、隣り合うマスの線と重ならないよう、マスの縁から少し内側に引く。下の辺は、マスの下線に付かないよう縁へ寄せる。 */
const cueOutlinePlacementClassName =
  "pointer-events-none absolute inset-x-1 top-1 bottom-0.5";

export function TakuzuCell({
  size,
  cellIndex,
  view,
  lineViolationNames,
  disabled,
  cue,
  spotlit,
  focusable,
  onElementChange,
  onCycle,
  onFocus,
}: TakuzuCellProps) {
  const { handlePointerDown, handleContextMenu } = useCellSecondaryClick();
  const { row, column } = getTakuzuCellPosition(size, cellIndex);
  const padding = getTerminalBoardPaddingInCell(size);
  const buttonRef = useCallback(
    (element: HTMLButtonElement | null) => onElementChange(cellIndex, element),
    [cellIndex, onElementChange],
  );

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={getTakuzuCellAccessibleName(
        { row, column },
        view,
        lineViolationNames,
      )}
      aria-disabled={view.given || undefined}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      onClick={() => onCycle(cellIndex, "forward")}
      onContextMenu={(event) =>
        handleContextMenu(event, () => {
          if (!disabled) {
            onCycle(cellIndex, "backward");
          }
        })
      }
      onPointerDown={handlePointerDown}
      onFocus={() => onFocus(cellIndex)}
      data-violated={view.inViolatingRun || undefined}
      className={cn(
        "group relative flex min-h-0 min-w-0 items-center justify-center",
        takuzuCellButtonClassName,
        takuzuCellSurfaceClassName,
      )}
      style={{ gridRow: row + 2, gridColumn: column + 2 }}
    >
      {/* 画面の縁の余白を押しても、いちばん近いマスに届くよう、端のマスの押せる範囲を余白まで広げる。 */}
      <span
        aria-hidden="true"
        className="absolute"
        style={{
          top: row === 0 ? `-${padding.block}` : 0,
          bottom: row === size - 1 ? `-${padding.block}` : 0,
          left: column === 0 ? `-${padding.inline}` : 0,
          right: column === size - 1 ? `-${padding.inline}` : 0,
        }}
      />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0",
          violationMarkTimingClassName,
          runViolationCellClassName,
        )}
        data-violation-face=""
      >
        <span className={violatedCellPressClassName} />
      </span>
      <span
        aria-hidden="true"
        data-focus-frame=""
        className={takuzuFocusFrameClassName}
      />
      {/* 隣り合うマスを抜いたとき、小数の位置で丸めた継ぎ目に覆いの線が残らないよう、1px ずつ重ねて抜く。 */}
      <TutorialSpotlight active={spotlit} className="-inset-px" />
      {cue?.kind === "fitted" && (
        <span
          aria-hidden="true"
          data-cell-cue={cue.kind}
          className={cueOutlinePlacementClassName}
        >
          <TutorialCue kind="acknowledgement" id={cue.id} ground="light" />
        </span>
      )}
      {(cue?.kind === "hint" || cue?.kind === "recall") && (
        <span
          aria-hidden="true"
          data-cell-cue="hint"
          className={cueOutlinePlacementClassName}
        >
          {cue.pointed ? (
            <TutorialCue
              kind="pointer"
              placement="center"
              ground="light"
              recallId={cue.kind === "recall" ? cue.id : null}
            />
          ) : (
            <TutorialCue
              kind="mark"
              ground="light"
              recallId={cue.kind === "recall" ? cue.id : null}
            />
          )}
        </span>
      )}
      {/*
        数字を常に独立した合成レイヤーに置く。動きの始めと終わりだけレイヤーが変わると、
        他の数字も小数ピクセルずれて盤面全体が揺れて見えるため。
      */}
      <span
        data-takuzu-tile={view.given ? "given" : "placed"}
        data-clear-wave-step={row}
        className={cn(
          "relative size-full will-change-transform",
          view.given
            ? playPartStyles.given
            : [
                playPartStyles.own,
                runViolationDigitClassName,
                violationDigitTimingClassName,
              ],
        )}
      >
        <TakuzuCellFace
          key={view.cell}
          cell={view.cell}
          given={view.given}
          size="board"
        />
      </span>
    </button>
  );
}
