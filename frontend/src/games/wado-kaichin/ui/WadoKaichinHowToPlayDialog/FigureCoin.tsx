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
  size?: keyof typeof sizeClassNames;
  clearing?: boolean;
  onClearAnimationComplete?: () => void;
};

const sizeClassNames = {
  example: "size-52",
  // ゴールの盤面の枠いっぱい。
  goal: "size-full",
  // 3つを矢印でつないでも、面に収まる大きさ。
  flow: "size-16 lg:size-32",
} as const;

/** 押せない硬貨。見せる硬貨と漢字は決まっているので、本番の一覧は読み込まない。 */
export function FigureCoin({
  surroundings,
  center,
  size = "example",
  clearing,
  onClearAnimationComplete,
}: FigureCoinProps) {
  return (
    <div
      {...getPlaySceneAttributes(wadoKaichinGroundDesign)}
      inert
      className="size-full"
    >
      <div className={sizeClassNames[size]}>
        <WadoKaichinCoin
          surroundings={surroundings}
          center={center}
          matchedPlaces={listWadoKaichinMatchedPlaces(
            surroundings,
            center,
            wadoKaichinGuideDictionary,
          )}
          small={size === "flow"}
          clearing={clearing}
          onClearAnimationComplete={onClearAnimationComplete}
        />
      </div>
    </div>
  );
}
