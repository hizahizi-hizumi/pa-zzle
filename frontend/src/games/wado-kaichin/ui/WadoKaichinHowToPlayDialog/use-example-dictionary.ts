import { useEffect, useState } from "react";
import { wadoKaichinDictionaryFile } from "@/games/wado-kaichin/problem/dictionary-file";
import type { WadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import { wadoKaichinGuideDictionary } from "@/games/wado-kaichin/tutorial/guide-examples";
import type { KanjiLookupStatus } from "@/games/wado-kaichin/ui/reading/ReadingPanel/ReadingLine";

type ExampleDictionary = {
  /** 本番の一覧。読み込めるまでは、例の手がかりのとおりに押せるだけの一覧で代える。 */
  dictionary: WadoKaichinDictionary;
  status: KanjiLookupStatus;
};

export function useExampleDictionary(): ExampleDictionary {
  const [status, setStatus] = useState<KanjiLookupStatus>(() =>
    wadoKaichinDictionaryFile.isLoaded() ? "ready" : "loading",
  );

  useEffect(() => {
    let active = true;
    wadoKaichinDictionaryFile.load().then(
      () => active && setStatus("ready"),
      () => active && setStatus("failed"),
    );
    return () => {
      active = false;
    };
  }, []);

  return {
    dictionary:
      status === "ready"
        ? wadoKaichinDictionaryFile.get()
        : wadoKaichinGuideDictionary,
    status,
  };
}
