import {
  isLineWorld,
  type PictureWorld,
} from "@/games/slide-puzzle/ui/prototype/world";

export function WorldGround({ world }: { world: PictureWorld }) {
  return (
    <div
      className="size-full"
      style={{ backgroundColor: isLineWorld(world) ? "#e9dfd0" : "#f3ebdd" }}
    />
  );
}
