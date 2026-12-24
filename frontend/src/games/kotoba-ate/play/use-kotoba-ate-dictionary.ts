import { useCallback, useMemo, useRef } from "react";
import { loadKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words-loader";
import type {
  KotobaAteAcceptedWords,
  KotobaAteWordLength,
} from "@/games/kotoba-ate/puzzle/word";

export type KotobaAteDictionary = {
  /** 読み終えた辞書。まだ読めていなければ `null`。 */
  getLoaded: () => KotobaAteAcceptedWords | null;
  load: () => Promise<KotobaAteAcceptedWords>;
};

export function useKotobaAteDictionary(
  wordLength: KotobaAteWordLength,
  /** 入れる言葉が決まっている場面で、辞書の代わりに使う。 */
  knownAcceptedWords: KotobaAteAcceptedWords | null = null,
): KotobaAteDictionary {
  const loadedRef = useRef(
    new Map<KotobaAteWordLength, KotobaAteAcceptedWords>(),
  );

  const load = useCallback(async () => {
    const acceptedWords = await loadKotobaAteAcceptedWords(wordLength);
    loadedRef.current.set(wordLength, acceptedWords);
    return acceptedWords;
  }, [wordLength]);

  return useMemo(
    () => ({
      getLoaded: () =>
        knownAcceptedWords ?? loadedRef.current.get(wordLength) ?? null,
      load,
    }),
    [knownAcceptedWords, wordLength, load],
  );
}
