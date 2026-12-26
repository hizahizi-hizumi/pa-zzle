import { getPlaySceneAttributes } from "@/components/play-scene";
import { fukumenzanGroundDesign } from "@/games/fukumenzan/ui/fukumenzan-ground-design";

export function FukumenzanGround() {
  return (
    <div
      {...getPlaySceneAttributes(fukumenzanGroundDesign)}
      className="size-full bg-play-ground"
    />
  );
}
