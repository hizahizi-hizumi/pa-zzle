import { getPlaySceneAttributes } from "@/components/play-scene";
import { packingPuzzleGroundDesign } from "@/games/packing-puzzle/ui/packing-puzzle-ground-design";

export function PackingPuzzleGround() {
  return (
    <div
      // 遊び方の例の面のように、プレイ画面の枠の外にも置く。
      {...getPlaySceneAttributes(packingPuzzleGroundDesign)}
      className="size-full bg-play-ground"
    />
  );
}
