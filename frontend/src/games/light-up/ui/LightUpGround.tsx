import { gallerySceneColorClassName } from "@/games/light-up/ui/gallery-scene-colors";
import { cn } from "@/lib/utils";

/** プレイ画面とチュートリアルの地。 */
export function LightUpGround() {
  return (
    <div
      className={cn(
        "size-full bg-(--gallery-wall)",
        gallerySceneColorClassName,
      )}
    />
  );
}
