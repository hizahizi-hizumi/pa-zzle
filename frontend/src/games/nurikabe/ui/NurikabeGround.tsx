import { nurikabeSceneColorClassName } from "@/games/nurikabe/ui/nurikabe-scene-colors";
import { worldGroundStyles } from "@/games/nurikabe/ui/prototype/WorldGround";
import { useWorld } from "@/games/nurikabe/ui/prototype/world";
import { cn } from "@/lib/utils";

export function NurikabeGround() {
  const world = useWorld();
  const { backgroundColor, ...texture } =
    world === "now" ? {} : worldGroundStyles[world];
  return (
    <div
      className={cn(
        "size-full bg-(--nurikabe-desk)",
        nurikabeSceneColorClassName,
      )}
      style={{ backgroundColor }}
    >
      <div
        className="size-full [mask-image:linear-gradient(transparent,black_72px,black_calc(100%-72px),transparent)]"
        style={texture}
      />
    </div>
  );
}
