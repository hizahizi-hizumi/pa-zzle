import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteState } from "@/games/kotoba-ate/puzzle/state";
import {
  KOTOBA_ATE_WORD_LENGTH,
  type KotobaAteAcceptedWords,
  type KotobaAteWord,
} from "@/games/kotoba-ate/puzzle/word";

export const KOTOBA_ATE_GUESS_LIMIT = 6;

const kotobaAteMarksAscending = ["absent", "elsewhere", "exact"] as const;

export type KotobaAteMark = (typeof kotobaAteMarksAscending)[number];

export type KotobaAteWordPair = {
  opener: KotobaAteWord;
  answer: KotobaAteWord;
};

export type KotobaAteMarkedWord = {
  word: KotobaAteWord;
  marks: readonly KotobaAteMark[];
};

export function markKotobaAteWord(
  word: KotobaAteWord,
  answer: KotobaAteWord,
): KotobaAteMark[] {
  const answerKana = [...answer];
  const wordKana = [...word];
  const unmatchedCounts = new Map<KotobaAteKana, number>();
  answerKana.forEach((kana, index) => {
    if (wordKana[index] !== kana) {
      unmatchedCounts.set(kana, (unmatchedCounts.get(kana) ?? 0) + 1);
    }
  });
  return wordKana.map((kana, index) => {
    if (answerKana[index] === kana) {
      return "exact";
    }
    const remaining = unmatchedCounts.get(kana) ?? 0;
    if (remaining === 0) {
      return "absent";
    }
    unmatchedCounts.set(kana, remaining - 1);
    return "elsewhere";
  });
}

export function listKotobaAteMarkedWords(
  { opener, answer }: KotobaAteWordPair,
  { guesses }: KotobaAteState,
): KotobaAteMarkedWord[] {
  return [opener, ...guesses].map((word) => ({
    word,
    marks: markKotobaAteWord(word, answer),
  }));
}

export function collectKotobaAteKanaMarks(
  markedWords: readonly KotobaAteMarkedWord[],
): ReadonlyMap<KotobaAteKana, KotobaAteMark> {
  const bestMarks = new Map<KotobaAteKana, KotobaAteMark>();
  for (const { word, marks } of markedWords) {
    [...word].forEach((kana, index) => {
      const mark = marks[index]!;
      const best = bestMarks.get(kana);
      if (
        best === undefined ||
        kotobaAteMarksAscending.indexOf(mark) >
          kotobaAteMarksAscending.indexOf(best)
      ) {
        bestMarks.set(kana, mark);
      }
    });
  }
  return bestMarks;
}

export function isKotobaAteSolved(
  { answer }: KotobaAteWordPair,
  { guesses }: KotobaAteState,
): boolean {
  return guesses.at(-1) === answer;
}

export function isKotobaAteExhausted(
  words: KotobaAteWordPair,
  state: KotobaAteState,
): boolean {
  return (
    state.guesses.length >= KOTOBA_ATE_GUESS_LIMIT &&
    !isKotobaAteSolved(words, state)
  );
}

export type KotobaAteDraftRejection = "incomplete" | "repeated" | "unknown";

const replaceableDraftRejections = [
  "unknown",
  "repeated",
] as const satisfies readonly KotobaAteDraftRejection[];

export type KotobaAteReplaceableDraftRejection =
  (typeof replaceableDraftRejections)[number];

/** 断られた言葉がもう使えず、次の文字で新しい言葉に入れ替えてよいか。 */
export function isReplaceableKotobaAteDraftRejection(
  reason: unknown,
): reason is KotobaAteReplaceableDraftRejection {
  return replaceableDraftRejections.some(
    (replaceable) => replaceable === reason,
  );
}

export function findKotobaAteDraftRejection(
  { opener }: KotobaAteWordPair,
  { guesses, draft }: KotobaAteState,
  acceptedWords: KotobaAteAcceptedWords,
): KotobaAteDraftRejection | null {
  if (draft.length < KOTOBA_ATE_WORD_LENGTH) {
    return "incomplete";
  }
  if (draft === opener || guesses.includes(draft)) {
    return "repeated";
  }
  return acceptedWords.has(draft) ? null : "unknown";
}
