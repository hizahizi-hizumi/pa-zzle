import { useCallback, useMemo, useRef } from "react";
import { loadKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words-loader";
import type { KotobaAteAcceptedWords } from "@/games/kotoba-ate/puzzle/word";

export type KotobaAteDictionary = {
  /** 読み終えた辞書。まだ読めていなければ `null`。 */
  getLoaded: () => KotobaAteAcceptedWords | null;
  load: () => Promise<KotobaAteAcceptedWords>;
};

export function useKotobaAteDictionary(
  /** 入れる言葉が決まっている場面で、辞書の代わりに使う。 */
  knownAcceptedWords: KotobaAteAcceptedWords | null = null,
): KotobaAteDictionary {
  const acceptedWordsRef = useRef(knownAcceptedWords);

  const load = useCallback(async () => {
    const acceptedWords = await loadKotobaAteAcceptedWords();
    acceptedWordsRef.current = acceptedWords;
    return acceptedWords;
  }, []);

  return useMemo(
    () => ({ getLoaded: () => acceptedWordsRef.current, load }),
    [load],
  );
}
