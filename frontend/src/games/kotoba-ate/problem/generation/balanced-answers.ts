import type { KotobaAteWord } from "@/games/kotoba-ate/puzzle/word";

const EDGE_LENGTH = 2;

export function getKotobaAteAnswerStart(word: KotobaAteWord): string {
  return word.slice(0, EDGE_LENGTH);
}

export function getKotobaAteAnswerEnding(word: KotobaAteWord): string {
  return word.slice(-EDGE_LENGTH);
}

/** 始まりか終わりの2文字が同じ答えの、数の上限。 */
export type KotobaAteAnswerEdgeLimits = { start: number; ending: number };

type Step = { word: KotobaAteWord; previous: Step | null };

function countBy(
  words: Iterable<KotobaAteWord>,
  getKey: (word: KotobaAteWord) => string,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const word of words) {
    const key = getKey(word);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/**
 * 選ぶ言葉を1つ増やす。上限に空きのある始まりから、選んでいない言葉を足し、選んだ言葉を外すことを交互にたどり、
 * 上限に空きのある終わりまで着ければ、その道筋の言葉を入れ替える。
 */
function growSelection(
  words: readonly KotobaAteWord[],
  selected: Set<KotobaAteWord>,
  limits: KotobaAteAnswerEdgeLimits,
): boolean {
  const startCounts = countBy(selected, getKotobaAteAnswerStart);
  const endingCounts = countBy(selected, getKotobaAteAnswerEnding);
  const reachedStarts = new Map<string, Step | null>();
  const reachedEndings = new Set<string>();
  const pendingStarts: string[] = [];

  function reachStart(start: string, step: Step | null): void {
    if (!reachedStarts.has(start)) {
      reachedStarts.set(start, step);
      pendingStarts.push(start);
    }
  }

  for (const word of words) {
    const start = getKotobaAteAnswerStart(word);
    if ((startCounts.get(start) ?? 0) < limits.start) {
      reachStart(start, null);
    }
  }
  for (const start of pendingStarts) {
    for (const word of words) {
      const ending = getKotobaAteAnswerEnding(word);
      if (
        getKotobaAteAnswerStart(word) !== start ||
        selected.has(word) ||
        reachedEndings.has(ending)
      ) {
        continue;
      }
      reachedEndings.add(ending);
      const added: Step = { word, previous: reachedStarts.get(start)! };
      if ((endingCounts.get(ending) ?? 0) < limits.ending) {
        for (
          let step: Step | null = added;
          step !== null;
          step = step.previous
        ) {
          if (!selected.delete(step.word)) {
            selected.add(step.word);
          }
        }
        return true;
      }
      for (const other of selected) {
        if (getKotobaAteAnswerEnding(other) === ending) {
          reachStart(getKotobaAteAnswerStart(other), {
            word: other,
            previous: added,
          });
        }
      }
    }
  }
  return false;
}

/**
 * 始まりと終わりの上限を守って `count` 語を選ぶ。`words` の先頭から、足りるだけの範囲の言葉で選ぶ。
 * 全部の言葉を使っても足りなければ `null` を返す。
 */
export function selectBalancedKotobaAteAnswers(
  words: readonly KotobaAteWord[],
  count: number,
  limits: KotobaAteAnswerEdgeLimits,
): KotobaAteWord[] | null {
  const selected = new Set<KotobaAteWord>();
  for (
    let length = 1;
    selected.size < count && length <= words.length;
    length += 1
  ) {
    growSelection(words.slice(0, length), selected, limits);
  }
  return selected.size < count
    ? null
    : words.filter((word) => selected.has(word));
}
