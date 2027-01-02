import { useEffect, useState } from "react";
import { wadoKaichinDictionaryFile } from "@/games/wado-kaichin/problem/dictionary-file";
import type { WadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";

/** 本番の熟語と読みの一覧。`open` の間に読み込み、読み込めるまでは null を返す。 */
export function useWadoKaichinDictionary(
  open: boolean,
): WadoKaichinDictionary | null {
  const [loaded, setLoaded] = useState(wadoKaichinDictionaryFile.isLoaded);

  useEffect(() => {
    if (!open) {
      return;
    }
    let active = true;
    wadoKaichinDictionaryFile.load().then(
      () => active && setLoaded(true),
      // 読み込めないことは null のままで伝わり、次に開いたときに読み込み直す。
      () => {},
    );
    return () => {
      active = false;
    };
  }, [open]);

  return loaded ? wadoKaichinDictionaryFile.get() : null;
}
