import {
  type KotobaAteSlots,
  kotobaAteSlotIndexes,
  readKotobaAteDraftSlots,
} from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteState } from "@/games/kotoba-ate/puzzle/state";
import type {
  KotobaAteAcceptedWords,
  KotobaAteWord,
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
  { guesses }: Pick<KotobaAteState, "guesses">,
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

/** 場所まで分かった文字。 */
export function listKotobaAteKnownKana(
  markedWords: readonly KotobaAteMarkedWord[],
): KotobaAteSlots {
  return kotobaAteSlotIndexes.map(
    (index) =>
      markedWords.find(({ marks }) => marks[index] === "exact")?.word[index] ??
      null,
  );
}

function countKana(
  kanaList: readonly KotobaAteKana[],
): Map<KotobaAteKana, number> {
  const counts = new Map<KotobaAteKana, number>();
  for (const kana of kanaList) {
    counts.set(kana, (counts.get(kana) ?? 0) + 1);
  }
  return counts;
}

/** 答えに入っていて、場所がまだ分からない文字。答えに2つ入っていると分かれば、2つ並べる。 */
export function listKotobaAteUnlocatedKana(
  markedWords: readonly KotobaAteMarkedWord[],
): KotobaAteKana[] {
  const includedCounts = new Map<KotobaAteKana, number>();
  for (const { word, marks } of markedWords) {
    const included = [...word].filter((_, index) => marks[index] !== "absent");
    for (const [kana, count] of countKana(included)) {
      includedCounts.set(kana, Math.max(includedCounts.get(kana) ?? 0, count));
    }
  }
  const knownCounts = countKana(
    listKotobaAteKnownKana(markedWords).filter((kana) => kana !== null),
  );
  return [...includedCounts].flatMap(([kana, count]) =>
    Array<KotobaAteKana>(
      Math.max(0, count - (knownCounts.get(kana) ?? 0)),
    ).fill(kana),
  );
}

/** 入力中の言葉。空いた場所があれば `null`。 */
export function readKotobaAteDraftWord(
  words: KotobaAteWordPair,
  state: KotobaAteState,
): KotobaAteWord | null {
  const slots = readKotobaAteDraftSlots(
    state.draft,
    listKotobaAteKnownKana(listKotobaAteMarkedWords(words, state)),
  );
  return slots.includes(null) ? null : slots.join("");
}

export function isKotobaAteSolved(
  { answer }: KotobaAteWordPair,
  { guesses }: Pick<KotobaAteState, "guesses">,
): boolean {
  return guesses.at(-1) === answer;
}

export function isKotobaAteExhausted(
  words: KotobaAteWordPair,
  state: Pick<KotobaAteState, "guesses">,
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
  words: KotobaAteWordPair,
  state: KotobaAteState,
  acceptedWords: KotobaAteAcceptedWords,
): KotobaAteDraftRejection | null {
  const word = readKotobaAteDraftWord(words, state);
  if (word === null) {
    return "incomplete";
  }
  if (word === words.opener || state.guesses.includes(word)) {
    return "repeated";
  }
  return acceptedWords.has(word) ? null : "unknown";
}
