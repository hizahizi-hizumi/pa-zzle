import { useEffect, useState } from "react";
import { wadoKaichinDictionaryFile } from "@/games/wado-kaichin/problem/dictionary-file";
import type { WadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import { wadoKaichinGuideDictionary } from "@/games/wado-kaichin/tutorial/guide-examples";

type GuideDictionary = {
  dictionary: WadoKaichinDictionary;
  /** 本番の一覧か。読み込めるまでは、手がかりのとおりに打つ読みだけが載った一覧で代える。 */
  complete: boolean;
};

/** チュートリアルと遊び方で使う、熟語と読みの一覧。`open` の間に本番の一覧を読み込む。 */
export function useGuideDictionary(open = true): GuideDictionary {
  const [loaded, setLoaded] = useState(wadoKaichinDictionaryFile.isLoaded);

  useEffect(() => {
    if (!open) {
      return;
    }
    let active = true;
    wadoKaichinDictionaryFile.load().then(
      () => active && setLoaded(true),
      // 読み込めなくても、手がかりのとおりには触れるので知らせない。
      () => {},
    );
    return () => {
      active = false;
    };
  }, [open]);

  return {
    dictionary: loaded
      ? wadoKaichinDictionaryFile.get()
      : wadoKaichinGuideDictionary,
    complete: loaded,
  };
}
