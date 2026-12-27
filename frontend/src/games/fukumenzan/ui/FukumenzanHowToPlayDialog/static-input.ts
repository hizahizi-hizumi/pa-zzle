import type { FukumenzanInputHandlers } from "@/games/fukumenzan/ui/board/use-fukumenzan-input";

function ignore() {}

const staticHandlers: FukumenzanInputHandlers = {
  onPointerDown: ignore,
  onPointerMove: ignore,
  onPointerUp: ignore,
  onPointerCancel: ignore,
  onClick: ignore,
};

export function getStaticLetterHandlers(): FukumenzanInputHandlers {
  return staticHandlers;
}

export function ignoreFigureEvent(): void {}
