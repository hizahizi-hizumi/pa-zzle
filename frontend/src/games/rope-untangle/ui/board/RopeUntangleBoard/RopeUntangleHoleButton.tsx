import type { ReactNode, Ref } from "react";

import {
  getHolePoints,
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
} from "@/games/rope-untangle/puzzle/board-geometry";
import { cn } from "@/lib/utils";

type RopeUntangleHoleButtonProps = {
  ref: Ref<HTMLButtonElement>;
  holeCount: number;
  hole: number;
  name: string;
  /** 四角い板で留めてある。 */
  pinned: boolean;
  selected: boolean;
  disabled: boolean;
  focusable: boolean;
  overlay?: ReactNode;
  onPress: (hole: number) => void;
  onFocus: (hole: number) => void;
};

/** 印とフォーカスの枠で囲む円の直径。盤の座標。 */
const HOLE_DIAMETER = 38;

/** 読み上げとキーボードのための操作。指とマウスは盤が直接受けるので、触れる面にはしない。 */
export function RopeUntangleHoleButton({
  ref,
  holeCount,
  hole,
  name,
  pinned,
  selected,
  disabled,
  focusable,
  overlay,
  onPress,
  onFocus,
}: RopeUntangleHoleButtonProps) {
  const { x, y } = getHolePoints(holeCount)[hole]!;
  return (
    <button
      ref={ref}
      type="button"
      aria-label={name}
      aria-pressed={selected}
      data-hole={hole}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      onFocus={() => onFocus(hole)}
      onClick={() => onPress(hole)}
      className={cn(
        "pointer-events-none absolute aspect-square -translate-1/2 outline-none focus-visible:z-10",
        // マウスで押した穴には、選んだ端や動かせる先の印に見えないよう、枠を出さない。
        "not-in-data-focused-by-mouse:focus-visible:outline-3 not-in-data-focused-by-mouse:focus-visible:outline-solid not-in-data-focused-by-mouse:focus-visible:outline-ring",
        // 板を囲む赤い線の四隅に、フォーカスの枠を重ねない。
        !pinned && "rounded-full",
      )}
      style={{
        left: `${(x / ROPE_UNTANGLE_BOARD_WIDTH) * 100}%`,
        top: `${(y / ROPE_UNTANGLE_BOARD_HEIGHT) * 100}%`,
        width: `${(HOLE_DIAMETER / ROPE_UNTANGLE_BOARD_WIDTH) * 100}%`,
      }}
    >
      {overlay}
    </button>
  );
}
