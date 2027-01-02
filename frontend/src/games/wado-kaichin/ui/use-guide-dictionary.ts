import { useWadoKaichinDictionary } from "@/games/wado-kaichin/play/use-wado-kaichin-dictionary";
import type { WadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import { wadoKaichinGuideDictionary } from "@/games/wado-kaichin/tutorial/guide-examples";

type GuideDictionary = {
  dictionary: WadoKaichinDictionary;
  /** 本番の一覧か。読み込めるまでは、手がかりのとおりに打つ読みだけが載った一覧で代える。 */
  complete: boolean;
};

/** チュートリアルと遊び方で使う、熟語と読みの一覧。読み込めなくても、手がかりのとおりには触れるので知らせない。 */
export function useGuideDictionary(open = true): GuideDictionary {
  const dictionary = useWadoKaichinDictionary(open);
  return {
    dictionary: dictionary ?? wadoKaichinGuideDictionary,
    complete: dictionary !== null,
  };
}
