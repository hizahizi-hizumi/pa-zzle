import { memo, type ReactNode, useCallback } from "react";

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
import {
  CARRIED_PEG_GAP,
  CARRIED_PEG_SCALE,
  createOffsetTransform,
} from "@/games/peg-solitaire/ui/board/peg-motion";
import { cn } from "@/lib/utils";

type PegSolitaireHoleProps = {
  board: PegSolitaireBoard;
  holeIndex: number;
  position: PegSolitairePosition;
  filled: boolean;
  selected: boolean;
  /** 跳べなかった先の穴として、印を付けるか。 */
  refusing: boolean;
  /** 引いている間の、穴の真ん中からのずれ。 */
  carriedOffsetPx: BoardPoint | null;
  /** どのペグも跳べなくなった盤か。 */
  stuck: boolean;
  /** 直前の操作で動くペグを、ほかのペグの上に描くか。 */
  raised: boolean;
  disabled: boolean;
  focusable: boolean;
  overlay?: ReactNode;
  onFocus: (holeIndex: number) => void;
  onElementChange: (
    holeIndex: number,
    element: HTMLButtonElement | null,
  ) => void;
};

const SELECTED_TRANSFORM = "translateY(-10%) scale(1.06)";

function getDiscStyle(diameter: number) {
  return { inset: `round(${((1 - diameter) / 2) * 100}%, 1px)` };
}

function PegSolitaireHoleButton({
  board: { rowCount, columnCount },
  holeIndex,
  position: { row, column },
  filled,
  selected,
  refusing,
  carriedOffsetPx,
  stuck,
  raised,
  disabled,
  focusable,
  overlay,
  onFocus,
  onElementChange,
}: PegSolitaireHoleProps) {
  const buttonRef = useCallback(
    (element: HTMLButtonElement | null) => onElementChange(holeIndex, element),
    [holeIndex, onElementChange],
  );
  const held = selected || carriedOffsetPx !== null;

  const draggable = filled && !disabled && !stuck;

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={`${row + 1}行${column + 1}列 ${filled ? "ペグ" : "空いた穴"}`}
      aria-pressed={filled ? selected : undefined}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      onFocus={() => onFocus(holeIndex)}
      className={cn(
        "absolute rounded-full outline-none focus-visible:outline-3 focus-visible:outline-play-line focus-visible:outline-solid focus-visible:-outline-offset-3 disabled:cursor-default",
        // 送る画面の中の盤でも、ペグを引く指では画面を送らせない。
        draggable && "touch-none",
        // 重ねる物と動くペグは穴の四角からはみ出すので、後に並ぶ穴の下に隠れないようにする。
        (raised || overlay != null) && "z-10",
        // 直前に動いたペグの上も通るので、さらに手前に描く。
        held && "z-20",
      )}
      style={{
        left: `${(column / columnCount) * 100}%`,
        top: `${(row / rowCount) * 100}%`,
        width: `${100 / columnCount}%`,
        height: `${100 / rowCount}%`,
      }}
    >
      {/* 丸いボタンは四隅に触れた指を受けないので、四角い要素で受ける。 */}
      {draggable && (
        <span aria-hidden="true" className="absolute inset-0 touch-none" />
      )}
      <span
        aria-hidden="true"
        className={cn("absolute rounded-full", playPartStyles.slot)}
        style={getDiscStyle(HOLE_DIAMETER)}
      />
      {/* 跳び越されて消えるときと、完成の演出の間だけ、動きで見せる。 */}
      {!filled && (
        <span
          aria-hidden="true"
          data-lost-peg=""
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
            // 跳べるペグが無いことを、動かせない壁と同じ塗りで見せる。残った白い物は、次に押す「待った」だけになる。
            stuck ? "bg-play-wall" : playPartStyles.touch,
            held && `outline-solid ${playLiftedOutlineClassNames.onLightFace}`,
          )}
          style={{
            ...getDiscStyle(PEG_DIAMETER),
            ...(held && { filter: PLAY_LIFTED_SHADOW }),
            ...(carriedOffsetPx && { boxShadow: CARRIED_PEG_GAP }),
            transform:
              carriedOffsetPx === null
                ? selected
                  ? SELECTED_TRANSFORM
                  : undefined
                : createOffsetTransform(carriedOffsetPx, CARRIED_PEG_SCALE),
          }}
        />
      )}
      {refusing && (
        <span
          aria-hidden="true"
          data-refusing=""
          className="absolute rounded-full border-(length:--border-width-play-wrong) border-play-wrong"
          style={getDiscStyle(filled ? PEG_DIAMETER : HOLE_DIAMETER)}
        />
      )}
      {overlay}
    </button>
  );
}

/** 引いている間は指が動くたびに盤を描くので、引いているペグの穴だけを描き直す。 */
export const PegSolitaireHole = memo(PegSolitaireHoleButton);
