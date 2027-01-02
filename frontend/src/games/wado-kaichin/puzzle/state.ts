export type WadoKaichinState = {
  /** 真ん中の穴に入れた漢字。 */
  center: string | null;
};

export const emptyWadoKaichinState: WadoKaichinState = { center: null };

/** 前の漢字と入れ替える。もう入っている漢字なら、同じ `state` を返す。 */
export function placeWadoKaichinKanji(
  state: WadoKaichinState,
  kanji: string,
): WadoKaichinState {
  return state.center === kanji ? state : { center: kanji };
}
