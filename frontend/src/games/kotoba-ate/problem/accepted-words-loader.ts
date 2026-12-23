import { decodeKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words";
import acceptedWordsUrl from "@/games/kotoba-ate/problem/accepted-words.txt?url";
import type { KotobaAteAcceptedWords } from "@/games/kotoba-ate/puzzle/word";

let acceptedWordsLoading: Promise<KotobaAteAcceptedWords> | undefined;

/** 読み込み失敗後も再取得できるよう、動的importではなくfetchを使う。 */
export function loadKotobaAteAcceptedWords(): Promise<KotobaAteAcceptedWords> {
  acceptedWordsLoading ??= fetchAcceptedWords().catch(
    function forgetFailedLoading(error: unknown) {
      acceptedWordsLoading = undefined;
      throw error;
    },
  );
  return acceptedWordsLoading;
}

async function fetchAcceptedWords(): Promise<KotobaAteAcceptedWords> {
  const response = await fetch(acceptedWordsUrl);
  if (!response.ok) {
    throw new Error(
      `Failed to load the Kotoba-ate accepted words: ${response.status}`,
    );
  }
  return decodeKotobaAteAcceptedWords(await response.text());
}

function resetAcceptedWordsLoading(): void {
  acceptedWordsLoading = undefined;
}

export const _private = { resetAcceptedWordsLoading };
