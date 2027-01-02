import {
  isWadoKaichinPlaceBeforeCenter,
  type WadoKaichinPlace,
  type WadoKaichinSurroundings,
  wadoKaichinPlaces,
} from "@/games/wado-kaichin/puzzle/rules";

const placeNames = {
  left: "左",
  top: "上",
  right: "右",
  bottom: "下",
} as const satisfies Record<WadoKaichinPlace, string>;

/** 硬貨の読み上げ。熟語になった所は、熟語も読む。 */
export function describeWadoKaichinCoin(
  surroundings: WadoKaichinSurroundings,
  center: string | null,
  matchedPlaces: readonly WadoKaichinPlace[],
): string {
  const around = wadoKaichinPlaces
    .map((place) => `${placeNames[place]}に${surroundings[place]}`)
    .join("、");
  if (center === null) {
    return `${around}。真ん中は空き`;
  }
  const words = matchedPlaces.map((place) =>
    isWadoKaichinPlaceBeforeCenter(place)
      ? surroundings[place] + center
      : center + surroundings[place],
  );
  return `${around}。真ん中に${center}。${
    words.length === 0 ? "熟語は無い" : `熟語は${words.join("、")}`
  }`;
}
