import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { useRef } from "react";

export type CellSecondaryClick = {
  handlePointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  handleContextMenu: (
    event: ReactMouseEvent<HTMLElement>,
    onSecondaryClick: () => void,
  ) => void;
};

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
    // タッチの長押しでも contextmenu が届く環境があるため、右クリックとみなさない。
    if (lastPointerTypeRef.current !== "touch") {
      onSecondaryClick();
    }
  }

  return { handlePointerDown, handleContextMenu };
}
