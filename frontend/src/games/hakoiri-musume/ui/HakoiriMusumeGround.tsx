import { getPlaySceneAttributes } from "@/components/play-scene";
import { hakoiriMusumeGroundDesign } from "@/games/hakoiri-musume/ui/hakoiri-musume-ground-design";

export function HakoiriMusumeGround() {
  return (
    <div
      // 遊び方の例の面のように、プレイ画面の枠の外にも置く。
      {...getPlaySceneAttributes(hakoiriMusumeGroundDesign)}
      className="size-full bg-play-ground"
    />
  );
}
