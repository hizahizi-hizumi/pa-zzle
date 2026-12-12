import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { useRef } from "react";

export type CellSecondaryClick = {
  /** マスの `onPointerDown` に渡し、押した入力の種類を覚える。 */
  handlePointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  /** マスの `onContextMenu` から呼び、マウスの右クリックのときだけ `onSecondaryClick` を呼ぶ。 */
  handleContextMenu: (
    event: ReactMouseEvent<HTMLElement>,
    onSecondaryClick: () => void,
  ) => void;
};

/** 盤面のマスの右クリックを、押したときとは別の操作（逆の向きに巡らせるなど）として受ける。 */
export function useCellSecondaryClick(): CellSecondaryClick {
  const lastPointerTypeRef = useRef<string | null>(null);

  function handlePointerDown(event: ReactPointerEvent<HTMLElement>): void {
    lastPointerTypeRef.current = event.pointerType;
  }

  function handleContextMenu(
    event: ReactMouseEvent<HTMLElement>,
    onSecondaryClick: () => void,
  ): void {
    event.preventDefault();
    // タッチの長押しでも contextmenu が届く環境があるため、マウスの右クリックに限る。
    if (lastPointerTypeRef.current !== "touch") {
      onSecondaryClick();
    }
  }

  return { handlePointerDown, handleContextMenu };
}
