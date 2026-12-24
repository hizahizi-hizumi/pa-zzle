import { decodeKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words";
import acceptedWords4Url from "@/games/kotoba-ate/problem/accepted-words.txt?url";
import acceptedWords5Url from "@/games/kotoba-ate/problem/accepted-words-5.txt?url";
import acceptedWords6Url from "@/games/kotoba-ate/problem/accepted-words-6.txt?url";
import acceptedWords7Url from "@/games/kotoba-ate/problem/accepted-words-7.txt?url";
import type {
  KotobaAteAcceptedWords,
  KotobaAteWordLength,
} from "@/games/kotoba-ate/puzzle/word";

const acceptedWordsUrls = {
  4: acceptedWords4Url,
  5: acceptedWords5Url,
  6: acceptedWords6Url,
  7: acceptedWords7Url,
} as const satisfies Record<KotobaAteWordLength, string>;

const loadingByLength = new Map<
  KotobaAteWordLength,
  Promise<KotobaAteAcceptedWords>
>();

export function loadKotobaAteAcceptedWords(
  wordLength: KotobaAteWordLength,
): Promise<KotobaAteAcceptedWords> {
  const current = loadingByLength.get(wordLength);
  if (current !== undefined) {
    return current;
  }
  const loading = fetchAcceptedWords(wordLength).catch(
    function forgetFailedLoading(error: unknown) {
      loadingByLength.delete(wordLength);
      throw error;
    },
  );
  loadingByLength.set(wordLength, loading);
  return loading;
}

async function fetchAcceptedWords(
  wordLength: KotobaAteWordLength,
): Promise<KotobaAteAcceptedWords> {
  // 読み込み失敗後も再取得できるよう、動的importではなくfetchを使う。
  const response = await fetch(acceptedWordsUrls[wordLength]);
  if (!response.ok) {
    throw new Error(
      `Failed to load the Kotoba-ate accepted words: ${response.status}`,
    );
  }
  return decodeKotobaAteAcceptedWords(await response.text(), wordLength);
}

function resetAcceptedWordsLoading(): void {
  loadingByLength.clear();
}

export const _private = { resetAcceptedWordsLoading };
