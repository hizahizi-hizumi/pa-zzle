import { useEffect, useMemo, useRef, useState } from "react";
import {
  getNextKotobaAteKanaForm,
  type KotobaAteKana,
} from "@/games/kotoba-ate/puzzle/kana";
import {
  collectKotobaAteKanaMarks,
  type KotobaAteMarkedWord,
} from "@/games/kotoba-ate/puzzle/rules";
import { playRecallSound } from "@/games/kotoba-ate/ui/use-kotoba-ate-sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

const positions = [0, 1, 2, 3] as const;
const START_MS = 260;
const STEP_MS = 270;
const KNOWN_STEP_MS = 90;
const HOLD_MS = 900;
export const LETTER_MS = 420;

export type Slots = readonly (KotobaAteKana | null)[];
const emptySlots: Slots = [null, null, null, null];

/** 場所まで分かった字。 */
function collectKnown(words: readonly KotobaAteMarkedWord[]): Slots {
  return positions.map(
    (index) =>
      words.find(({ marks }) => marks[index] === "exact")?.word[index] ?? null,
  );
}

/** 答えに入っているが、まだ場所の決まっていない字。 */
function collectFloating(words: readonly KotobaAteMarkedWord[]): string[] {
  const needed = new Map<string, number>();
  for (const { word, marks } of words) {
    const counts = new Map<string, number>();
    marks.forEach((mark, index) => {
      if (mark !== "absent") {
        const kana = word[index]!;
        counts.set(kana, (counts.get(kana) ?? 0) + 1);
      }
    });
    for (const [kana, count] of counts) {
      needed.set(kana, Math.max(needed.get(kana) ?? 0, count));
    }
  }
  const known = collectKnown(words);
  return [...needed].flatMap(([kana, count]) =>
    Array<string>(
      Math.max(0, count - known.filter((slot) => slot === kana).length),
    ).fill(kana),
  );
}

function revealPart(
  words: readonly KotobaAteMarkedWord[],
  count: number,
): readonly KotobaAteMarkedWord[] {
  const latest = words.at(-1)!;
  return [
    ...words.slice(0, -1),
    { word: latest.word.slice(0, count), marks: latest.marks.slice(0, count) },
  ];
}

/** 分かっている字は早く、分かっていない字は1つずつ、最後の1字だけはためて返す。 */
function planReveal(words: readonly KotobaAteMarkedWord[]): number[] {
  const { word, marks } = words.at(-1)!;
  const known = collectKnown(words.slice(0, -1));
  const asked = positions.filter((index) => known[index] !== word[index]);
  const last = asked.at(-1);
  let at = START_MS;
  return positions.map((index) => {
    const decides =
      index === last &&
      positions.every((other) => other === index || marks[other] === "exact");
    if (decides) {
      at += HOLD_MS;
    }
    const start = at;
    at += asked.includes(index) ? STEP_MS : KNOWN_STEP_MS;
    return start;
  });
}

export function useRecall({
  markedWords,
  submissionId,
}: {
  markedWords: readonly KotobaAteMarkedWord[];
  submissionId: number | null;
}) {
  const [shown, setShown] = useState({
    id: submissionId,
    count: 4,
    done: true,
  });
  if (shown.id !== submissionId) {
    const animated = submissionId !== null && !prefersReducedMotion();
    setShown({
      id: submissionId,
      count: animated ? 0 : 4,
      done: !animated,
    });
  }
  const plan = useMemo(() => planReveal(markedWords), [markedWords]);
  const timers = useRef<number[]>([]);
  const animating = !shown.done;

  useEffect(() => {
    if (!animating) {
      return;
    }
    const { marks } = markedWords.at(-1)!;
    const list = plan.map((at, index) =>
      window.setTimeout(() => {
        playRecallSound(marks[index]!);
        setShown((value) => ({ ...value, count: index + 1 }));
      }, at),
    );
    list.push(
      window.setTimeout(
        () => setShown((value) => ({ ...value, done: true })),
        plan[3]! + LETTER_MS,
      ),
    );
    timers.current = list;
    return () => {
      for (const timer of list) {
        window.clearTimeout(timer);
      }
    };
  }, [animating, plan, markedWords]);

  function finishReveal() {
    if (animating) {
      setShown((value) => ({ ...value, count: 4, done: true }));
    }
  }

  const revealed = useMemo(
    () => revealPart(markedWords, shown.count),
    [markedWords, shown.count],
  );
  return {
    animating,
    revealedCount: shown.count,
    known: useMemo(() => collectKnown(revealed), [revealed]),
    floating: useMemo(() => collectFloating(revealed), [revealed]),
    kanaMarks: useMemo(() => collectKotobaAteKanaMarks(revealed), [revealed]),
    finishReveal,
    endMs: plan[3]! + LETTER_MS,
  };
}

/** 4つの場所に、好きな順で字を置く。 */
export function useSlots(known: Slots, resetKey: string) {
  const [state, setState] = useState({
    key: resetKey,
    placed: emptySlots,
    order: [] as readonly number[],
    selected: null as number | null,
  });
  const current =
    state.key === resetKey
      ? state
      : { key: resetKey, placed: emptySlots, order: [], selected: null };
  // 続けて打った字を取りこぼさないよう、いちばん新しい値を持っておく。
  const latest = useRef(current);
  latest.current = current;

  function update(next: typeof current) {
    latest.current = next;
    setState(next);
  }
  function findCursor(value: typeof current): number | null {
    if (value.selected !== null) {
      return value.selected;
    }
    const from = (value.order.at(-1) ?? -1) + 1;
    return (
      [...positions.slice(from), ...positions.slice(0, from)].find(
        (index) => known[index] === null && value.placed[index] === null,
      ) ?? null
    );
  }

  return {
    placed: current.placed,
    word: positions.map((index) => current.placed[index] ?? known[index]!),
    cursor: findCursor(current),
    lastKana: current.placed[current.order.at(-1) ?? -1] ?? "",
    hasPlaced: current.order.length > 0,
    select(index: number) {
      update({
        ...latest.current,
        selected: latest.current.selected === index ? null : index,
      });
    },
    place(kana: string): boolean {
      const value = latest.current;
      const index = findCursor(value);
      if (index === null) {
        return false;
      }
      update({
        ...value,
        selected: null,
        placed: value.placed.map((slot, at) => (at === index ? kana : slot)),
        order: [...value.order.filter((at) => at !== index), index],
      });
      return true;
    },
    erase() {
      const value = latest.current;
      const index =
        value.selected !== null && value.placed[value.selected] !== null
          ? value.selected
          : value.order.at(-1);
      if (index === undefined) {
        return;
      }
      update({
        ...value,
        selected: index,
        placed: value.placed.map((slot, at) => (at === index ? null : slot)),
        order: value.order.filter((at) => at !== index),
      });
    },
    changeForm(): boolean {
      const value = latest.current;
      const index = value.order.at(-1);
      const kana = index === undefined ? null : value.placed[index]!;
      if (index === undefined || !kana) {
        return false;
      }
      const next = getNextKotobaAteKanaForm(kana);
      update({
        ...value,
        placed: value.placed.map((slot, at) => (at === index ? next : slot)),
      });
      return next !== kana;
    },
    clear() {
      update({
        key: resetKey,
        placed: emptySlots,
        order: [],
        selected: null,
      });
    },
  };
}
