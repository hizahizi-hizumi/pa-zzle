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
const HOLD_MS = 750;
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
    /** 返事を出し終えたときに分かっている字。返事の途中に打った字の場所は、これで決める。 */
    settledKnown: useMemo(() => collectKnown(markedWords), [markedWords]),
    /** 今の返事が来る前から分かっていた字。返事を待つ間も、分かったままに見せる。 */
    priorKnown: useMemo(
      () => collectKnown(markedWords.slice(0, -1)),
      [markedWords],
    ),
    floating: useMemo(() => collectFloating(revealed), [revealed]),
    kanaMarks: useMemo(() => collectKotobaAteKanaMarks(revealed), [revealed]),
    finishReveal,
    endMs: plan[3]! + LETTER_MS,
  };
}

type SlotState = {
  key: string;
  placed: Slots;
  order: readonly number[];
  selected: number | null;
  tapped: boolean;
  /** 分かっている字を打ち直して、通り過ぎた場所。 */
  passed: readonly number[];
};

function createSlotState(key: string): SlotState {
  return {
    key,
    placed: emptySlots,
    order: [],
    selected: null,
    tapped: false,
    passed: [],
  };
}

// 遊び方を開いて戻っても、打ちかけの字を残す。
let savedState = createSlotState("");

/** 4つの場所に、好きな順で字を置く。 */
export function useSlots(known: Slots, resetKey: string) {
  const [state, setState] = useState(savedState);
  const current = state.key === resetKey ? state : createSlotState(resetKey);
  // 続けて打った字を取りこぼさないよう、いちばん新しい値を持っておく。
  const latest = useRef(current);
  latest.current = current;

  function update(next: SlotState) {
    latest.current = next;
    savedState = next;
    setState(next);
  }
  function findCursor(value: SlotState): number | null {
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
  /** 頭から全部打つ人のために、飛ばした場所の分かっている字は、打っても置かずに通す。 */
  function findPassing(value: SlotState, kana: string): number | null {
    if (value.selected !== null) {
      return null;
    }
    const from = (value.order.at(-1) ?? -1) + 1;
    const cursor = findCursor(value);
    const to = cursor === null || cursor < from ? positions.length : cursor;
    const next = positions
      .slice(from, to)
      .find((index) => !value.passed.includes(index));
    return next !== undefined && known[next] === kana ? next : null;
  }
  /** 「゛゜小」が効く場所。選んだ字があればその字、無ければ最後に置いた字。 */
  function findEditable(value: SlotState): number | undefined {
    return value.selected !== null && value.placed[value.selected] !== null
      ? value.selected
      : value.order.at(-1);
  }
  function read(value: SlotState): (string | null)[] {
    return positions.map((index) => value.placed[index] ?? known[index]!);
  }

  return {
    placed: current.placed,
    word: read(current),
    readLatestWord: () => read(latest.current),
    cursor: findCursor(current),
    lastKana: current.placed[findEditable(current) ?? -1] ?? "",
    hasPlaced: current.order.length > 0,
    select(index: number) {
      const same = latest.current.tapped && latest.current.selected === index;
      update({
        ...latest.current,
        selected: same ? null : index,
        tapped: !same,
      });
    },
    place(kana: string): boolean {
      const value = latest.current;
      const passing = findPassing(value, kana);
      if (passing !== null) {
        update({ ...value, passed: [...value.passed, passing] });
        return true;
      }
      const index = findCursor(value);
      if (index === null) {
        return false;
      }
      update({
        ...value,
        selected: null,
        tapped: false,
        placed: value.placed.map((slot, at) => (at === index ? kana : slot)),
        order: [...value.order.filter((at) => at !== index), index],
      });
      return true;
    },
    erase() {
      const value = latest.current;
      const tapped = value.tapped ? value.selected : null;
      if (tapped !== null && value.placed[tapped] === null) {
        return;
      }
      const index = tapped ?? value.order.at(-1);
      if (index === undefined) {
        return;
      }
      update({
        ...value,
        selected: index,
        tapped: false,
        passed: value.passed.filter((at) => at < index),
        placed: value.placed.map((slot, at) => (at === index ? null : slot)),
        order: value.order.filter((at) => at !== index),
      });
    },
    changeForm(): boolean {
      const value = latest.current;
      const index = findEditable(value);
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
      update(createSlotState(resetKey));
    },
  };
}
