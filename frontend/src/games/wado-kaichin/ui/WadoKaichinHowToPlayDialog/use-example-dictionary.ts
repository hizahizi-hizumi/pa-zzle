import { useEffect, useState } from "react";
import { wadoKaichinDictionaryFile } from "@/games/wado-kaichin/problem/dictionary-file";
import type { WadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import { wadoKaichinGuideDictionary } from "@/games/wado-kaichin/tutorial/guide-examples";

/** 本番の一覧。読み込めるまでは、例の手がかりのとおりに押せるだけの一覧で代える。 */
export function useExampleDictionary(): WadoKaichinDictionary {
  const [loaded, setLoaded] = useState(wadoKaichinDictionaryFile.isLoaded);

  useEffect(() => {
    let active = true;
    wadoKaichinDictionaryFile.load().then(
      () => active && setLoaded(true),
      // 読み込めなくても、手がかりのとおりには触れるので知らせない。
      () => {},
    );
    return () => {
      active = false;
    };
  }, []);

  return loaded ? wadoKaichinDictionaryFile.get() : wadoKaichinGuideDictionary;
}
