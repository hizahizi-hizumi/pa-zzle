import type { World } from "@/games/slide-puzzle/ui/prototype/world";

type GroundWorld = Exclude<World, "current">;

const groundColors: Record<GroundWorld, string> = {
  toy: "#f4d47a",
  line: "#e9dfd0",
  sky: "#f3ebdd",
  hai: "#c6d4c8",
  urushi: "#e6ded2",
};

export function WorldGround({ world }: { world: GroundWorld }) {
  return (
    <div
      className="size-full"
      style={{ backgroundColor: groundColors[world] }}
    />
  );
}
