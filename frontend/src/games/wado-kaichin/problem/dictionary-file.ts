import dictionaryUrl from "@/games/wado-kaichin/problem/dictionary.json?url";
import {
  createWadoKaichinDictionary,
  type WadoKaichinDictionaryFile,
} from "@/games/wado-kaichin/puzzle/dictionary";
import { createLoadableJson } from "@/lib/loadable-json";

/** 熟語と読みの一覧。ゲームの一覧に載せるだけで配信物の入口が重くならないよう、遊ぶときに読み込む。 */
export const wadoKaichinDictionaryFile = createLoadableJson({
  url: dictionaryUrl,
  name: "Wado Kaichin dictionary",
  parse: (json) =>
    createWadoKaichinDictionary(json as WadoKaichinDictionaryFile),
});
