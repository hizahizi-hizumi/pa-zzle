import { type MouseEvent, type ReactNode, useCallback } from "react";

import {
  PLAY_LIFTED_SHADOW,
  playLiftedOutlineClassNames,
  playPartStyles,
} from "@/components/play-part-styles";
import type {
  PegSolitaireBoard,
  PegSolitairePosition,
} from "@/games/peg-solitaire/puzzle/board";
import {
  type BoardPoint,
  HOLE_DIAMETER,
  PEG_DIAMETER,
} from "@/games/peg-solitaire/ui/board/board-geometry";
import { cn } from "@/lib/utils";

type PegSolitaireHoleProps = {
  board: PegSolitaireBoard;
  holeIndex: number;
  position: PegSolitairePosition;
  filled: boolean;
  selected: boolean;
  /** 引いている間の、穴の真ん中からのずれ。 */
  carriedOffsetPx: BoardPoint | null;
  /** 直前の手で跳び越されて消えるペグを、消える動きの間だけ描くか。 */
  losingPeg: boolean;
  /** 直前の操作で動くペグを、ほかのペグの上に描くか。 */
  raised: boolean;
  disabled: boolean;
  focusable: boolean;
  overlay?: ReactNode;
  onClick: (holeIndex: number, event: MouseEvent<HTMLButtonElement>) => void;
  onFocus: (holeIndex: number) => void;
  onElementChange: (
    holeIndex: number,
    element: HTMLButtonElement | null,
  ) => void;
};

const SELECTED_TRANSFORM = "translateY(-10%) scale(1.06)";

function getDiscStyle(diameter: number) {
  return { inset: `${((1 - diameter) / 2) * 100}%` };
}

export function PegSolitaireHole({
  board: { rowCount, columnCount },
  holeIndex,
  position: { row, column },
  filled,
  selected,
  carriedOffsetPx,
  losingPeg,
  raised,
  disabled,
  focusable,
  overlay,
  onClick,
  onFocus,
  onElementChange,
}: PegSolitaireHoleProps) {
  const buttonRef = useCallback(
    (element: HTMLButtonElement | null) => onElementChange(holeIndex, element),
    [holeIndex, onElementChange],
  );
  const held = selected || carriedOffsetPx !== null;

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={`${row + 1}行${column + 1}列 ${filled ? "ペグ" : "空いた穴"}`}
      aria-pressed={filled ? selected : undefined}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      onClick={(event) => onClick(holeIndex, event)}
      onFocus={() => onFocus(holeIndex)}
      className={cn(
        "absolute rounded-full outline-none focus-visible:outline-3 focus-visible:outline-play-line focus-visible:outline-solid focus-visible:-outline-offset-3 disabled:cursor-default",
        // 送る画面の中の盤でも、ペグを引く指では画面を送らせない。
        filled && "touch-none",
        // 重ねる物は穴の四角からはみ出すことがあるので、後に並ぶ穴の下に隠れないようにする。
        (held || raised || overlay != null) && "z-10",
      )}
      style={{
        left: `${(column / columnCount) * 100}%`,
        top: `${(row / rowCount) * 100}%`,
        width: `${100 / columnCount}%`,
        height: `${100 / rowCount}%`,
      }}
    >
      <span
        aria-hidden="true"
        className={cn("absolute rounded-full", playPartStyles.slot)}
        style={getDiscStyle(HOLE_DIAMETER)}
      />
      {losingPeg && (
        <span
          aria-hidden="true"
          data-losing-peg=""
          className={cn(
            "absolute rounded-full opacity-0",
            playPartStyles.touch,
          )}
          style={getDiscStyle(PEG_DIAMETER)}
        />
      )}
      {filled && (
        <span
          aria-hidden="true"
          data-peg=""
          className={cn(
            "absolute rounded-full",
            playPartStyles.touch,
            held && `outline-solid ${playLiftedOutlineClassNames.onLightFace}`,
          )}
          style={{
            ...getDiscStyle(PEG_DIAMETER),
            ...(held && { filter: PLAY_LIFTED_SHADOW }),
            transform:
              carriedOffsetPx === null
                ? selected
                  ? SELECTED_TRANSFORM
                  : undefined
                : `translate(${carriedOffsetPx.x}px, ${carriedOffsetPx.y}px)`,
          }}
        />
      )}
      {overlay}
    </button>
  );
}
