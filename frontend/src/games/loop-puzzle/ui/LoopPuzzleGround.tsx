import { pinBoardColorStyle } from "@/games/loop-puzzle/ui/pin-board-colors";
import { WorldGround } from "@/games/loop-puzzle/ui/prototype/WorldGround";
import { usePrototypeWorld } from "@/games/loop-puzzle/ui/prototype/world-store";

export function LoopPuzzleGround() {
  const world = usePrototypeWorld();
  return world === "current" ? (
    <div
      className="size-full bg-(--pin-board-ground)"
      style={pinBoardColorStyle}
    />
  ) : (
    <WorldGround world={world} />
  );
}
