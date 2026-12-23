import { pinBoardColorStyle } from "@/games/loop-puzzle/ui/pin-board-colors";

export function LoopPuzzleGround() {
  return (
    <div
      className="size-full bg-(--pin-board-ground)"
      style={pinBoardColorStyle}
    />
  );
}
