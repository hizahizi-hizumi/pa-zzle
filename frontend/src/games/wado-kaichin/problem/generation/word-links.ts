import {
  isWadoKaichinPlaceBeforeCenter,
  type WadoKaichinPlace,
} from "@/games/wado-kaichin/puzzle/rules";

/** 続く字と、その順番（1 から）。 */
export type WadoKaichinContinuations = ReadonlyMap<string, number>;

export type WadoKaichinWordLinks = {
  /** その位置に置いた漢字と、矢印の向きに熟語になる真ん中の字。一覧に先に出る熟語の字ほど前に並ぶ。 */
  getContinuations: (
    place: WadoKaichinPlace,
    kanji: string,
  ) => WadoKaichinContinuations;
};

const noContinuations: WadoKaichinContinuations = new Map();

export function createWadoKaichinWordLinks(
  words: readonly string[],
): WadoKaichinWordLinks {
  const afterFirst = new Map<string, Map<string, number>>();
  const beforeSecond = new Map<string, Map<string, number>>();

  function add(
    table: Map<string, Map<string, number>>,
    kanji: string,
    center: string,
  ): void {
    const continuations = table.get(kanji) ?? new Map<string, number>();
    continuations.set(center, continuations.size + 1);
    table.set(kanji, continuations);
  }

  for (const [first = "", second = ""] of words) {
    add(afterFirst, first, second);
    add(beforeSecond, second, first);
  }
  return {
    getContinuations(place, kanji) {
      const table = isWadoKaichinPlaceBeforeCenter(place)
        ? afterFirst
        : beforeSecond;
      return table.get(kanji) ?? noContinuations;
    },
  };
}
