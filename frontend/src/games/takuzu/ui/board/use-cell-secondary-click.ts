import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { useRef } from "react";

export type TakuzuCellSecondaryClick = {
  handlePointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  handleContextMenu: (
    event: ReactMouseEvent<HTMLElement>,
    onSecondaryClick: () => void,
  ) => void;
};

export function useTakuzuCellSecondaryClick(): TakuzuCellSecondaryClick {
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
