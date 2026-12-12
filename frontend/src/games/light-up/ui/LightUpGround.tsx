import { gallerySceneColorStyle } from "@/games/light-up/ui/gallery-scene-colors";

/** プレイ画面の地。 */
export function LightUpGround() {
  return (
    <div
      className="size-full bg-(--gallery-wall)"
      style={gallerySceneColorStyle}
    />
  );
}
