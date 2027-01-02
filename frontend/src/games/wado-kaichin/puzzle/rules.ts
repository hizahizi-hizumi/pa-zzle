import type { WadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";

/** 真ん中の字の、まわりの漢字の位置。左と上の漢字は熟語の1字目、右と下の漢字は2字目になる。 */
export const wadoKaichinPlaces = ["left", "top", "right", "bottom"] as const;

export type WadoKaichinPlace = (typeof wadoKaichinPlaces)[number];

export type WadoKaichinSurroundings = Readonly<
  Record<WadoKaichinPlace, string>
>;

const placesBeforeCenter: readonly WadoKaichinPlace[] = ["left", "top"];

export function isWadoKaichinPlaceBeforeCenter(
  place: WadoKaichinPlace,
): boolean {
  return placesBeforeCenter.includes(place);
}

/** まわりの漢字と真ん中の字を、矢印の向きに並べた言葉。 */
export function joinWadoKaichinWord(
  surroundings: WadoKaichinSurroundings,
  place: WadoKaichinPlace,
  center: string,
): string {
  return isWadoKaichinPlaceBeforeCenter(place)
    ? surroundings[place] + center
    : center + surroundings[place];
}

/** 真ん中の字と熟語になる漢字の位置。字が無ければ、どこも熟語にならない。 */
export function listWadoKaichinMatchedPlaces(
  surroundings: WadoKaichinSurroundings,
  center: string | null,
  { isWord }: Pick<WadoKaichinDictionary, "isWord">,
): readonly WadoKaichinPlace[] {
  if (center === null) {
    return [];
  }
  return wadoKaichinPlaces.filter((place) =>
    isWadoKaichinPlaceBeforeCenter(place)
      ? isWord(surroundings[place], center)
      : isWord(center, surroundings[place]),
  );
}

export function isWadoKaichinSolved(
  matchedPlaces: readonly WadoKaichinPlace[],
): boolean {
  return matchedPlaces.length === wadoKaichinPlaces.length;
}
