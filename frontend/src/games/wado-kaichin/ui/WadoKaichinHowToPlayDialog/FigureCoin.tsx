import { getPlaySceneAttributes } from "@/components/play-scene";
import {
  listWadoKaichinMatchedPlaces,
  type WadoKaichinSurroundings,
} from "@/games/wado-kaichin/puzzle/rules";
import { wadoKaichinGuideDictionary } from "@/games/wado-kaichin/tutorial/guide-examples";
import { WadoKaichinCoin } from "@/games/wado-kaichin/ui/board/WadoKaichinCoin";
import { wadoKaichinGroundDesign } from "@/games/wado-kaichin/ui/wado-kaichin-ground-design";

type FigureCoinProps = {
  surroundings: WadoKaichinSurroundings;
  center: string | null;
};

export function FigureCoin({ surroundings, center }: FigureCoinProps) {
  return (
    <div {...getPlaySceneAttributes(wadoKaichinGroundDesign)}>
      <div className="size-56">
        <WadoKaichinCoin
          surroundings={surroundings}
          center={center}
          matchedPlaces={listWadoKaichinMatchedPlaces(
            surroundings,
            center,
            wadoKaichinGuideDictionary,
          )}
        />
      </div>
    </div>
  );
}
