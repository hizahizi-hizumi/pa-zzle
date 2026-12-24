import { kotobaAteSceneColorClassName } from "@/games/kotoba-ate/ui/scene-colors";
import { cn } from "@/lib/utils";

export function KotobaAteGround() {
  return (
    <div
      className={cn(
        kotobaAteSceneColorClassName,
        "size-full bg-(--kotoba-ground)",
      )}
    />
  );
}
