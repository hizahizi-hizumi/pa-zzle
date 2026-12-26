import { getPlaySceneAttributes } from "@/components/play-scene";
import { make24GroundDesign } from "@/games/make-24/ui/make-24-ground-design";

/** プレイ画面・チュートリアル・遊び方の例に共通の地。 */
export function Make24Ground() {
  return (
    <div
      {...getPlaySceneAttributes(make24GroundDesign)}
      className="size-full bg-play-ground"
    />
  );
}
