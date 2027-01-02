import type { WadoKaichinWordLinks } from "@/games/wado-kaichin/problem/generation/word-links";
import {
  isWadoKaichinPlaceBeforeCenter,
  type WadoKaichinPlace,
  type WadoKaichinSurroundings,
  wadoKaichinPlaces,
} from "@/games/wado-kaichin/puzzle/rules";

export type WadoKaichinNearMiss = {
  /** 3つの漢字と熟語になる字。 */
  kanji: string;
  /** 残り1つの漢字と作る、一覧に無い言葉。 */
  word: string;
};

/**
 * 3つの漢字とだけ熟語になる字と、残り1つの漢字と作る言葉。その言葉を遊ぶ人が熟語だと思うと、答えがもう1つあるように見える。
 * 残り1つの漢字と同じ字なら、「年年」のように同じ字を重ねた言葉になる。「年々」を思い浮かべる人がいるので、これも数える。
 */
export function listWadoKaichinNearMisses(
  surroundings: WadoKaichinSurroundings,
  { getContinuations }: WadoKaichinWordLinks,
): WadoKaichinNearMiss[] {
  const missingPlacesByKanji = new Map<string, WadoKaichinPlace[]>();
  const everyContinuations = wadoKaichinPlaces.map((place) =>
    getContinuations(place, surroundings[place]),
  );
  for (const kanji of new Set(
    everyContinuations.flatMap((continuations) => [...continuations.keys()]),
  )) {
    missingPlacesByKanji.set(
      kanji,
      wadoKaichinPlaces.filter(
        (_, index) => !everyContinuations[index]!.has(kanji),
      ),
    );
  }
  return [...missingPlacesByKanji].flatMap(([kanji, [place, ...others]]) => {
    if (place === undefined || others.length > 0) {
      return [];
    }
    const shown = surroundings[place];
    return [
      {
        kanji,
        word: isWadoKaichinPlaceBeforeCenter(place)
          ? shown + kanji
          : kanji + shown,
      },
    ];
  });
}
