import { nurikabeSceneColorClassName } from "@/games/nurikabe/ui/nurikabe-scene-colors";
import { cn } from "@/lib/utils";

export function NurikabeGround() {
  return (
    <div
      className={cn(
        "size-full bg-(--nurikabe-ground)",
        nurikabeSceneColorClassName,
      )}
    />
  );
}
