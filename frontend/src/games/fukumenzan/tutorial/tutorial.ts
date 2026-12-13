import { fukumenzanGuideExampleProblems } from "@/games/fukumenzan/problem/guide-examples";
import { getFukumenzanEquationStructure } from "@/games/fukumenzan/puzzle/equation";
import {
  isFukumenzanSolved,
  listFukumenzanMiscalculatedColumns,
} from "@/games/fukumenzan/puzzle/rules";
import {
  createInitialFukumenzanState,
  type FukumenzanDigit,
  type FukumenzanPuzzleState,
  fukumenzanDigits,
} from "@/games/fukumenzan/puzzle/state";
import {
  placeFukumenzanDigit,
  returnFukumenzanDigit,
  toggleFukumenzanCandidate,
} from "@/games/fukumenzan/puzzle/transitions";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type FukumenzanTutorialRuleId = "same" | "sum" | "different";

/** 文字や札を選ぶだけの操作とメモの切り替えは盤面を変えないので、ここでは扱わない。 */
export type FukumenzanTutorialAction =
  | { type: "place"; letter: number; digit: FukumenzanDigit }
  | { type: "return"; letter: number }
  | { type: "candidate"; letter: number; digit: FukumenzanDigit };

/**
 * 手を引く1手順。どの手順も1つの文字に印を付け、手順の間はその文字への操作だけを受け付ける。
 * - `kind`: `operation` は札の入れ方を教える手順で、入れる札にも印を付ける。`placement` は印の文字に入る札を自分で選ばせる。
 *   `candidates` は印の文字に入りうる数字を候補として書かせ、`candidateDigits` だけを書いたら次の手順へ進む。
 * - `letter`: 印を付ける文字。
 * - `reasonPlaces`: その手を決める桁（決め手）。一の位を0として数える。
 * - `cuedDigit`: 札の入れ方を教える手順で入れさせる札。
 * - `notesMode`: この手順で札を押すときのメモの切り替え。違う向きのときは、切り替えに印を付ける。
 * - `pointer`: 文字に添える指の置き場所（その文字のマスの桁と、マスのどこから指すか）。`null` なら画面が決める。
 */
export type FukumenzanTutorialStep = TutorialStep<FukumenzanTutorialRuleId> & {
  kind: "operation" | "placement" | "candidates";
  letter: number;
  reasonPlaces: readonly number[];
  cuedDigit: FukumenzanDigit | null;
  candidateDigits: readonly FukumenzanDigit[];
  notesMode: boolean;
  pointer: { place: number; placement: "center" | "below" } | null;
};

/**
 * 盤面を変えた最後の手。
 * - `fitsStep`: 手を引いている手順を、手順どおりに終えた。
 * - `reasonPlaces`: 手順を終えた手の決め手の桁。手順を終えていなければ空。
 */
export type FukumenzanTutorialMove = {
  letter: number;
  fitsStep: boolean;
  reasonPlaces: readonly number[];
};

/** `moveCount` は、同じ文字への合図をやり直す目印に使う。 */
export type FukumenzanTutorialBoardState = {
  puzzleState: FukumenzanPuzzleState;
  moveCount: number;
  lastMove: FukumenzanTutorialMove | null;
};

export type FukumenzanTutorialSituation = TutorialSituation<
  FukumenzanTutorialRuleId,
  FukumenzanTutorialStep
>;

/** 次に押す所。手を引く間だけ付ける。 */
export type FukumenzanTutorialCueTarget =
  | { kind: "notes" }
  | { kind: "letter"; letter: number }
  | { kind: "card"; digit: FukumenzanDigit };

/**
 * 手を離した後に「ヒント」で見せる手がかり。
 * - `wrong-digit`: 答えと違う札が入っている文字。
 * - `decided`: 1つの桁だけで札が決まる文字と、その桁。
 * - `candidates`: 1つの桁で入りうる数字を絞り、別の桁で決まる文字と、その2つの桁。
 */
export type FukumenzanTutorialHint =
  | { kind: "wrong-digit"; letter: number; message: TutorialMessage }
  | {
      kind: "decided" | "candidates";
      letter: number;
      reasonPlaces: readonly number[];
      message: TutorialMessage;
    };

/** 8841 + 1641 = 10482。 */
export const FUKUMENZAN_TUTORIAL_PROBLEM =
  fukumenzanGuideExampleProblems.tutorial;

const structure = getFukumenzanEquationStructure(FUKUMENZAN_TUTORIAL_PROBLEM);

export const FUKUMENZAN_TUTORIAL_LETTERS = structure.letters;

const solutionByLetter: Readonly<Record<string, FukumenzanDigit>> = {
  Y: 8,
  A: 4,
  T: 1,
  E: 6,
  M: 0,
  U: 2,
};

const solution: readonly FukumenzanDigit[] = structure.letters.map(
  (letterText) => solutionByLetter[letterText]!,
);

function letterOf(letterText: string): number {
  const letter = structure.letters.indexOf(letterText);
  if (letter < 0) {
    throw new RangeError(`Fukumenzan tutorial has no letter ${letterText}`);
  }
  return letter;
}

function nameLetter(letter: number): string {
  return structure.letters[letter]!;
}

const placeNames = ["一の位", "十の位", "百の位", "千の位", "万の位"] as const;

function namePlace(place: number): string {
  return placeNames[place]!;
}

const ALL_DIGITS_MASK = 0b11_1111_1111;

function listMaskDigits(mask: number): FukumenzanDigit[] {
  return fukumenzanDigits.filter((digit) => (mask >> digit) & 1);
}

function countMaskDigits(mask: number): number {
  return listMaskDigits(mask).length;
}

/**
 * 盤面から読めること。
 * - `letters`: 文字ごとの入りうる数字（数字のビットの集まり）。札の入った文字は1つだけ。
 * - `carries`: 桁ごとの、右の桁から入る繰り上がりの値の集まり。添字は一の位を0とし、最後はいちばん左の桁から左へ出る繰り上がり。
 */
type FukumenzanTutorialKnowledge = {
  letters: readonly number[];
  carries: readonly number[];
};

/**
 * 読むときに使うルール。使わない読みは、手順で示すルールがその手の決め手になることを確かめるのに使う。
 * - `different`: 違う文字には違う数字が入る。
 * - `sameLetter`: 同じ文字には同じ数字が入る。使わない読みは、1つの桁に同じ文字が2つ以上あるとき、2つ目からを何も分からない
 *   別の数字として読む。既定は使う。
 * - `sum`: 桁の足し算。使わない読みは、桁から何も絞らない。既定は使う。
 */
type FukumenzanTutorialReading = {
  different: boolean;
  sameLetter?: boolean;
  sum?: boolean;
};

type FukumenzanColumnReading = {
  letters: ReadonlyMap<number, number>;
  carryIn: number;
  carryOut: number;
};

/**
 * 札の入った文字（と、`assumed` で絞った文字）から読み始める。答えが1桁長いので、答えのいちばん左の桁へ入る繰り上がりは1とする。
 * ほかの繰り上がりは、2つの数の足し算なので0か1。
 */
function createKnowledge(
  placedDigits: readonly (FukumenzanDigit | null)[],
  { different }: FukumenzanTutorialReading,
  assumed: ReadonlyMap<number, number> = new Map(),
): FukumenzanTutorialKnowledge {
  const usedMask = placedDigits.reduce<number>(
    (mask, digit) => (digit === null ? mask : mask | (1 << digit)),
    0,
  );
  const { columns } = structure;
  const carryMask = (1 << FUKUMENZAN_TUTORIAL_PROBLEM.addends.length) - 1;
  return {
    letters: placedDigits.map((digit, letter) =>
      digit === null
        ? (assumed.get(letter) ?? ALL_DIGITS_MASK) &
          (different ? ~usedMask : ALL_DIGITS_MASK)
        : 1 << digit,
    ),
    carries: Array.from({ length: columns.length + 1 }, (_, place) => {
      if (place === 0 || place === columns.length) {
        return 0b1;
      }
      return place === columns.length - 1 ? 0b10 : carryMask;
    }),
  };
}

/** 1つの桁の式に合う組を書き出し、桁の文字と繰り上がりに入りうる値を返す。組が1つも無ければ `null`。 */
function readColumn(
  knowledge: FukumenzanTutorialKnowledge,
  place: number,
  { different, sameLetter = true, sum = true }: FukumenzanTutorialReading,
): FukumenzanColumnReading | null {
  const { addendLetters, resultLetter } = structure.columns[place]!;
  const letters = [...new Set([...addendLetters, resultLetter])];
  if (!sum) {
    return {
      letters: new Map(
        letters.map((letter) => [letter, knowledge.letters[letter]!]),
      ),
      carryIn: knowledge.carries[place]!,
      carryOut: knowledge.carries[place + 1]!,
    };
  }
  // 桁の項。`null` は、同じ文字に同じ数字が入ることを使わない読みで、2つ目からの同じ文字を何も分からない数字として読む項。
  const seenLetters = new Set<number>();
  const terms = [...addendLetters, resultLetter].map((letter) => {
    const independent = !sameLetter && seenLetters.has(letter);
    seenLetters.add(letter);
    return independent ? null : letter;
  });
  const addendTerms = terms.slice(0, -1);
  const resultTerm = terms.at(-1)!;
  const freeTermIndices = terms.flatMap((term, index) =>
    term === null ? [index] : [],
  );
  const values = new Map<number, number>();
  const freeValues = new Map<number, number>();
  const found = new Map(letters.map((letter) => [letter, 0]));
  let carryIn = 0;
  let carryOut = 0;

  function readTerm(term: number | null, index: number): number {
    return term === null ? freeValues.get(index)! : values.get(term)!;
  }

  function collect(): void {
    for (const carry of listMaskDigits(knowledge.carries[place]!)) {
      const total = addendTerms.reduce<number>(
        (partial, term, index) => partial + readTerm(term, index),
        carry,
      );
      const outgoing = Math.floor(total / 10);
      if (
        total % 10 !== readTerm(resultTerm, terms.length - 1) ||
        !((knowledge.carries[place + 1]! >> outgoing) & 1)
      ) {
        continue;
      }
      for (const letter of letters) {
        found.set(letter, found.get(letter)! | (1 << values.get(letter)!));
      }
      carryIn |= 1 << carry;
      carryOut |= 1 << outgoing;
    }
  }

  function assignFree(index: number): void {
    if (index === freeTermIndices.length) {
      collect();
      return;
    }
    for (const digit of fukumenzanDigits) {
      freeValues.set(freeTermIndices[index]!, digit);
      assignFree(index + 1);
    }
  }

  function assign(index: number): void {
    if (index === letters.length) {
      assignFree(0);
      return;
    }
    const letter = letters[index]!;
    for (const digit of listMaskDigits(knowledge.letters[letter]!)) {
      if (different && [...values.values()].includes(digit)) {
        continue;
      }
      values.set(letter, digit);
      assign(index + 1);
      values.delete(letter);
    }
  }

  assign(0);
  return carryIn === 0 ? null : { letters: found, carryIn, carryOut };
}

/** 文字の候補は変えず、繰り上がりだけを、どの桁で読んでも変わらなくなるまで絞る。合わない盤面なら `null`。 */
function closeCarries(
  knowledge: FukumenzanTutorialKnowledge,
  reading: FukumenzanTutorialReading,
): FukumenzanTutorialKnowledge | null {
  const carries = [...knowledge.carries];
  for (let changed = true; changed; ) {
    changed = false;
    for (let place = 0; place < structure.columns.length; place += 1) {
      const column = readColumn({ ...knowledge, carries }, place, reading);
      if (column === null) {
        return null;
      }
      const carryIn = carries[place]! & column.carryIn;
      const carryOut = carries[place + 1]! & column.carryOut;
      if (carryIn !== carries[place] || carryOut !== carries[place + 1]) {
        carries[place] = carryIn;
        carries[place + 1] = carryOut;
        changed = true;
      }
    }
  }
  return { ...knowledge, carries };
}

type FukumenzanDecidedLetter = {
  letter: number;
  digit: FukumenzanDigit;
  place: number;
};

/**
 * 決まっていない文字のうち、繰り上がりを読んだうえで、1つの桁だけで数字が1つに決まる文字。桁は一の位から順に探す。
 * 候補を覚えずに読む人の読みで、文字の候補は `knowledge` のまま使う。
 */
function findDecidedLetters(
  knowledge: FukumenzanTutorialKnowledge,
  reading: FukumenzanTutorialReading,
): FukumenzanDecidedLetter[] {
  const closed = closeCarries(knowledge, reading);
  if (closed === null) {
    return [];
  }
  const decided = new Map<number, FukumenzanDecidedLetter>();
  for (let place = 0; place < structure.columns.length; place += 1) {
    const column = readColumn(closed, place, reading);
    for (const [letter, mask] of column?.letters ?? []) {
      if (
        countMaskDigits(closed.letters[letter]!) > 1 &&
        countMaskDigits(mask) === 1 &&
        !decided.has(letter)
      ) {
        decided.set(letter, {
          letter,
          digit: listMaskDigits(mask)[0]!,
          place,
        });
      }
    }
  }
  return [...decided.values()];
}

/** 1つの桁だけで読める、文字の入りうる数字。 */
function readLetterCandidates(
  knowledge: FukumenzanTutorialKnowledge,
  letter: number,
  place: number,
  reading: FukumenzanTutorialReading,
): readonly FukumenzanDigit[] {
  const closed = closeCarries(knowledge, reading);
  const mask =
    closed === null
      ? 0
      : (readColumn(closed, place, reading)?.letters.get(letter) ?? 0);
  return listMaskDigits(mask & (closed?.letters[letter] ?? 0));
}

type FukumenzanCandidateReading = {
  letter: number;
  candidates: readonly FukumenzanDigit[];
  candidatePlace: number;
  place: number;
  digit: FukumenzanDigit;
};

/**
 * レベル1の読み: 1つの桁で文字に入りうる数字を2つか3つに絞って覚え（メモに書き）、別の桁でその中から1つに決める。
 * 1つの桁だけで決まる文字が無いときに使う。
 */
function findCandidateReading(
  knowledge: FukumenzanTutorialKnowledge,
): FukumenzanCandidateReading | null {
  const reading = { different: true };
  for (let letter = 0; letter < knowledge.letters.length; letter += 1) {
    if (countMaskDigits(knowledge.letters[letter]!) === 1) {
      continue;
    }
    for (
      let candidatePlace = 0;
      candidatePlace < structure.columns.length;
      candidatePlace += 1
    ) {
      const candidates = readLetterCandidates(
        knowledge,
        letter,
        candidatePlace,
        reading,
      );
      if (candidates.length < 2 || candidates.length > 3) {
        continue;
      }
      const narrowed = {
        ...knowledge,
        letters: knowledge.letters.with(
          letter,
          candidates.reduce<number>((mask, digit) => mask | (1 << digit), 0),
        ),
      };
      for (let place = 0; place < structure.columns.length; place += 1) {
        if (place === candidatePlace) {
          continue;
        }
        const decided = readLetterCandidates(narrowed, letter, place, reading);
        if (decided.length === 1) {
          return {
            letter,
            candidates,
            candidatePlace,
            place,
            digit: decided[0]!,
          };
        }
      }
    }
  }
  return null;
}

/** 桁の足し算のルール。示す手順の一言と、解き終えたときの振り返りで同じ文を使う。 */
const sumRuleLabel =
  "全ての桁で上の数字と繰り上がりを足すと\nその一の位が答えの数字になります";

const T = letterOf("T");
const U = letterOf("U");
const M = letterOf("M");
const Y = letterOf("Y");

const steps: readonly FukumenzanTutorialStep[] = [
  {
    kind: "operation",
    letter: T,
    reasonPlaces: [],
    cuedDigit: 1,
    candidateDigits: [],
    notesMode: false,
    pointer: null,
    introducedRuleId: "same",
    message: {
      headline: "Tを押してから下の1の札を押すと\n全てのTに1が入ります",
      detail:
        "答えは上の数より1桁長いので\n答えの左はしには繰り上がりの1が入ります",
    },
  },
  {
    kind: "placement",
    letter: U,
    reasonPlaces: [0],
    cuedDigit: null,
    candidateDigits: [],
    notesMode: false,
    pointer: null,
    introducedRuleId: "sum",
    message: {
      headline: sumRuleLabel,
      detail: "一の位のUに札を入れます",
    },
  },
  {
    kind: "placement",
    letter: M,
    reasonPlaces: [3, 4],
    cuedDigit: null,
    candidateDigits: [],
    notesMode: false,
    pointer: null,
    introducedRuleId: "different",
    message: {
      headline: "0〜9の札は1枚ずつしかないので\n違う文字には違う数字が入ります",
      detail:
        "千の位の上の数字と繰り上がりを足すと\n10か11なのでMに入るのは0か1です",
    },
  },
  {
    kind: "candidates",
    letter: Y,
    reasonPlaces: [3, 4],
    cuedDigit: null,
    candidateDigits: [8, 9],
    notesMode: true,
    // 答えの行の Y の下はメモの切り替えなので、百の位の Y の下（決め手でない E）から指し、候補の帯と決め手の桁を隠さない。
    pointer: { place: 2, placement: "below" },
    introducedRuleId: null,
    message: {
      headline:
        "メモをオンにして文字と札を押すと\nその文字に入るかもしれない数字を小さく書けます",
      detail: "千の位を見て\nYに入るかもしれない数字を全部書きます",
    },
  },
  {
    kind: "placement",
    letter: Y,
    reasonPlaces: [1],
    cuedDigit: null,
    candidateDigits: [],
    notesMode: false,
    pointer: { place: 2, placement: "below" },
    introducedRuleId: null,
    message: {
      headline: "Yに入るのは8か9です\n十の位を見てどちらかに決めます",
      detail:
        "十の位は繰り上がりが無くAを2つ足すだけなので\nYに入るのは偶数です",
    },
  },
];

/**
 * 入口から完成までの段の数。手を引く手順ごとに1段、手を離した後の残りを1段とする。
 * 本番は入れた札の正誤を途中で示さないので、答えと同じ札の数では数えない。
 */
export const FUKUMENZAN_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

/** 手を引く手順で札を入れた文字。手を離した後の違反で、直す所の印から外す。 */
const steppedLetters: ReadonlySet<number> = new Set(
  steps
    .filter((step) => step.kind !== "candidates")
    .map(({ letter }) => letter),
);

function hasSameDigits(
  left: readonly FukumenzanDigit[],
  right: readonly FukumenzanDigit[],
): boolean {
  return (
    left.length === right.length &&
    left.every((digit, index) => digit === right[index])
  );
}

function fulfillsStep(
  step: FukumenzanTutorialStep,
  { placedDigits, candidateDigits }: FukumenzanPuzzleState,
): boolean {
  return step.kind === "candidates"
    ? hasSameDigits(candidateDigits[step.letter]!, step.candidateDigits)
    : placedDigits[step.letter] === solution[step.letter];
}

/**
 * 手を引いている手順で受け付ける操作。印の文字への操作だけを受け、ほかの文字に入っている札を運び込む手は受けない
 * （運び出された文字が空になるため）。
 */
function acceptsStepAction(
  step: FukumenzanTutorialStep,
  { placedDigits }: FukumenzanPuzzleState,
  action: FukumenzanTutorialAction,
): boolean {
  if (action.letter !== step.letter) {
    return false;
  }
  switch (step.kind) {
    case "operation":
      return action.type === "place" && action.digit === step.cuedDigit;
    case "placement":
      return (
        action.type === "return" ||
        (action.type === "place" &&
          (placedDigits[action.letter] === action.digit ||
            !placedDigits.includes(action.digit)))
      );
    case "candidates":
      return action.type === "candidate";
  }
}

function applyAction(
  puzzleState: FukumenzanPuzzleState,
  action: FukumenzanTutorialAction,
): FukumenzanPuzzleState {
  switch (action.type) {
    case "place":
      return placeFukumenzanDigit(puzzleState, action.letter, action.digit);
    case "return":
      return returnFukumenzanDigit(puzzleState, action.letter);
    case "candidate":
      return toggleFukumenzanCandidate(
        puzzleState,
        action.letter,
        action.digit,
      );
  }
}

/** 計算違いの知らせは、桁の足し算を示した後だけ出す。 */
export function getFukumenzanTutorialMiscalculatedColumns(
  { earnedRuleIds }: FukumenzanTutorialSituation,
  { puzzleState }: FukumenzanTutorialBoardState,
): readonly number[] {
  return earnedRuleIds.includes("sum")
    ? listFukumenzanMiscalculatedColumns(
        FUKUMENZAN_TUTORIAL_PROBLEM,
        puzzleState,
      )
    : [];
}

function perform(
  situation: FukumenzanTutorialSituation,
  state: FukumenzanTutorialBoardState,
  action: FukumenzanTutorialAction,
): { state: FukumenzanTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { step } = situation;
  if (step !== null && !acceptsStepAction(step, state.puzzleState, action)) {
    return { state, outcome: "ignored" };
  }
  const puzzleState = applyAction(state.puzzleState, action);
  if (puzzleState === state.puzzleState) {
    return { state, outcome: "ignored" };
  }
  const fitsStep = step !== null && fulfillsStep(step, puzzleState);
  const next: FukumenzanTutorialBoardState = {
    puzzleState,
    moveCount: state.moveCount + 1,
    lastMove: {
      letter: action.letter,
      fitsStep,
      reasonPlaces: fitsStep ? step.reasonPlaces : [],
    },
  };
  if (isFukumenzanSolved(FUKUMENZAN_TUTORIAL_PROBLEM, puzzleState)) {
    return { state: next, outcome: "solved" };
  }
  if (fitsStep) {
    return { state: next, outcome: "stepped" };
  }
  return {
    state: next,
    outcome:
      getFukumenzanTutorialMiscalculatedColumns(situation, next).length > 0
        ? "violated"
        : "continued",
  };
}

function describeViolation(
  situation: FukumenzanTutorialSituation,
  state: FukumenzanTutorialBoardState,
): TutorialMessage {
  const places = getFukumenzanTutorialMiscalculatedColumns(situation, state);
  const { step } = situation;
  return {
    headline:
      places.length === 0
        ? "足し算が合わない桁があります"
        : `${places.map(namePlace).join("と")}の足し算が合いません`,
    detail:
      step !== null
        ? `${nameLetter(step.letter)}に別の札を入れます`
        : "枠で囲まれた文字に入れた札を見直します",
  };
}

/**
 * 足し算が合わない桁の中で、直す所として印を付ける文字。手を引く間は手順の文字だけ。手を離した後は、合わない桁にある、
 * 遊ぶ人が札を入れた文字の全部で、手順で入れたままの文字は除く。最後に動かした文字だけを責めると、合っている文字を直させてしまうため。
 */
export function getFukumenzanTutorialViolationLetters(
  situation: FukumenzanTutorialSituation,
  state: FukumenzanTutorialBoardState,
): readonly number[] {
  const places = getFukumenzanTutorialMiscalculatedColumns(situation, state);
  if (places.length === 0) {
    return [];
  }
  const { step } = situation;
  if (step !== null) {
    return [step.letter];
  }
  const letters = places.flatMap((place) => {
    const { addendLetters, resultLetter } = structure.columns[place]!;
    return [...addendLetters, resultLetter];
  });
  return [...new Set(letters)]
    .filter((letter) => {
      const digit = state.puzzleState.placedDigits[letter];
      return (
        digit !== null &&
        !(steppedLetters.has(letter) && digit === solution[letter])
      );
    })
    .sort((left, right) => left - right);
}

/**
 * 手を引いている手順の文字に入らない札を入れたか、入らない数字を候補に書いたときの一言。
 * 札は、その数字では式に合う組が無い桁を、決め手の桁から先に探して言う。違反の一言を出すときは使わない。
 */
export function describeFukumenzanTutorialMistake(
  { step }: FukumenzanTutorialSituation,
  { puzzleState, lastMove }: FukumenzanTutorialBoardState,
): TutorialMessage | null {
  if (step === null || lastMove?.letter !== step.letter || lastMove.fitsStep) {
    return null;
  }
  const letterText = nameLetter(step.letter);
  if (step.kind === "candidates") {
    const wrong = puzzleState.candidateDigits[step.letter]!.find(
      (digit) => !step.candidateDigits.includes(digit),
    );
    return wrong === undefined
      ? null
      : {
          headline: `${wrong}は${letterText}に入りません`,
          detail: `${wrong}の札をもう一度押すと\n書いた${wrong}を消せます`,
        };
  }
  const digit = puzzleState.placedDigits[step.letter];
  if (digit === null || digit === undefined) {
    return null;
  }
  const placedDigits = puzzleState.placedDigits.with(step.letter, null);
  const reading = { different: true };
  const knowledge =
    closeCarries(createKnowledge(placedDigits, reading), reading) ??
    createKnowledge(placedDigits, reading);
  const assumed = {
    ...knowledge,
    letters: knowledge.letters.with(step.letter, 1 << digit),
  };
  const otherPlaces = structure.columns
    .map((_, place) => place)
    .filter((place) => !step.reasonPlaces.includes(place));
  const place = [...step.reasonPlaces, ...otherPlaces].find(
    (candidate) => readColumn(assumed, candidate, reading) === null,
  );
  return {
    headline:
      place === undefined
        ? `${letterText}に${digit}は入りません`
        : `${letterText}が${digit}だと\n${namePlace(place)}の足し算が合いません`,
    detail: `${letterText}に別の札を入れます`,
  };
}

/**
 * 手順の一言を、盤面と入力の様子に合わせて言い替える。言い替えなければ `null`。
 * - 候補を書く手順で、書いた候補が足りないときは、あといくつかを言う。
 * - 札を入れる手順で、メモの切り替えがオンのままなら、オフにしてから入れることを言う。
 */
export function describeFukumenzanTutorialStep(
  { step }: FukumenzanTutorialSituation,
  { puzzleState }: FukumenzanTutorialBoardState,
  notesMode: boolean,
): TutorialMessage | null {
  if (step === null) {
    return null;
  }
  if (step.kind !== "candidates") {
    return notesMode === step.notesMode
      ? null
      : {
          ...step.message,
          detail: `メモをオフにして${nameLetter(step.letter)}に札を入れます`,
        };
  }
  if (!notesMode) {
    return null;
  }
  const written = puzzleState.candidateDigits[step.letter]!.filter((digit) =>
    step.candidateDigits.includes(digit),
  ).length;
  return written === 0
    ? null
    : {
        ...step.message,
        detail: `${nameLetter(step.letter)}に入るかもしれない数字はあと${step.candidateDigits.length - written}つです`,
      };
}

export function getFukumenzanTutorialCueTarget(
  { step }: FukumenzanTutorialSituation,
  {
    notesMode,
    selectedLetter,
  }: { notesMode: boolean; selectedLetter: number | null },
): FukumenzanTutorialCueTarget | null {
  if (step === null) {
    return null;
  }
  if (notesMode !== step.notesMode) {
    return { kind: "notes" };
  }
  if (
    step.kind === "operation" &&
    step.cuedDigit !== null &&
    selectedLetter === step.letter
  ) {
    return { kind: "card", digit: step.cuedDigit };
  }
  return { kind: "letter", letter: step.letter };
}

/**
 * 手を引いている間に、盤面を変えずに終わった手への一言。言い替えなければ `null`（印を濃くし直すだけにする）。
 * - `place`: 文字に札を入れようとした。候補を書く手順で、メモをオンにせずに入れようとしたときと、札を入れる手順で、ほかの文字に
 *   入っている札を運び込もうとしたときに言う。
 * - `used-slot`: 文字を選んでから、ほかの文字に入っている札の空いた所を押した。
 */
export function describeFukumenzanTutorialIgnoredPress(
  { step }: FukumenzanTutorialSituation,
  { puzzleState }: FukumenzanTutorialBoardState,
  press: {
    kind: "place" | "used-slot";
    letter: number;
    digit: FukumenzanDigit;
  },
): TutorialMessage | null {
  if (step === null || press.letter !== step.letter) {
    return null;
  }
  if (press.kind === "place" && step.kind === "candidates") {
    return {
      headline: `札を入れる前にメモをオンにして\n${nameLetter(step.letter)}に入るかもしれない数字を書きます`,
      detail: null,
    };
  }
  const holder = puzzleState.placedDigits.indexOf(press.digit);
  return holder < 0 || step.kind !== "placement"
    ? null
    : {
        headline: `${press.digit}の札はもう${nameLetter(holder)}に入っています`,
        detail: `${nameLetter(step.letter)}に別の札を入れます`,
      };
}

/** 手を引いている間に押せる文字。手順の文字だけで、ほかの文字を押したら印を濃くし直す。 */
export function isFukumenzanTutorialLetterSelectable(
  { step }: FukumenzanTutorialSituation,
  letter: number,
): boolean {
  return step === null || step.letter === letter;
}

/** 手を引いている間にメモの切り替えを押せるか。手順の向きと違うときだけ切り替えられる。 */
export function canToggleFukumenzanTutorialNotes(
  { step }: FukumenzanTutorialSituation,
  notesMode: boolean,
): boolean {
  return step === null || step.notesMode !== notesMode;
}

/** 手を離した後に「ヒント」で見せる手がかり。手を引いている間と、解けた後は `null`。 */
export function findFukumenzanTutorialHint(
  { step }: FukumenzanTutorialSituation,
  { puzzleState }: FukumenzanTutorialBoardState,
): FukumenzanTutorialHint | null {
  if (step !== null) {
    return null;
  }
  const wrongLetter = puzzleState.placedDigits.findIndex(
    (digit, letter) => digit !== null && digit !== solution[letter],
  );
  if (wrongLetter >= 0) {
    return {
      kind: "wrong-digit",
      letter: wrongLetter,
      message: {
        headline: `${nameLetter(wrongLetter)}に入れた札は答えと違います`,
        detail: `${nameLetter(wrongLetter)}に別の札を入れます`,
      },
    };
  }
  const knowledge = createKnowledge(puzzleState.placedDigits, {
    different: true,
  });
  const [decided] = findDecidedLetters(knowledge, { different: true });
  if (decided !== undefined) {
    return {
      kind: "decided",
      letter: decided.letter,
      reasonPlaces: [decided.place],
      message: {
        headline: `${namePlace(decided.place)}を見て${nameLetter(decided.letter)}を決めます`,
        detail: null,
      },
    };
  }
  const reading = findCandidateReading(knowledge);
  if (reading === null) {
    return null;
  }
  return {
    kind: "candidates",
    letter: reading.letter,
    reasonPlaces: [reading.candidatePlace, reading.place],
    message: {
      headline: `${nameLetter(reading.letter)}に入るのは${reading.candidates.join("か")}です\n${namePlace(reading.place)}を見て${reading.candidates.length === 2 ? "どちらか" : "どれか"}に決めます`,
      detail: null,
    },
  };
}

/**
 * 入口から完成までの進み具合。手を引く間は終えた手順の数で進め、手を離した後は解けるまで進めない。
 * 解けたときは、出す側が満たす。
 */
export function getFukumenzanTutorialProgressRatio(stepIndex: number): number {
  return (
    Math.min(stepIndex, steps.length) / FUKUMENZAN_TUTORIAL_PROGRESS_STEP_COUNT
  );
}

function createBoardState(
  puzzleState: FukumenzanPuzzleState,
): FukumenzanTutorialBoardState {
  return { puzzleState, moveCount: 0, lastMove: null };
}

export const fukumenzanTutorial: Tutorial<
  FukumenzanTutorialRuleId,
  FukumenzanTutorialStep,
  FukumenzanTutorialBoardState,
  FukumenzanTutorialAction
> = {
  intro: {
    purpose: "文字に0〜9の数字を入れて\n正しい足し算の式にするパズルです",
    goalCaption: "同じ文字には同じ数字が入ります",
  },
  rules: [
    { id: "same", label: "同じ文字には同じ数字が入ります" },
    { id: "sum", label: sumRuleLabel },
    { id: "different", label: "違う文字には違う数字が入ります" },
  ],
  steps,
  freePlay: { headline: "残りの文字にも札を入れてみましょう", detail: null },
  completion: {
    home: {
      headline: "完成です",
      detail: "数の左はしに0が入らないことなど\nほかのルールは遊び方にあります",
    },
    play: {
      headline: "完成です",
      detail:
        "遊んでいた問題と同じルールです\n数の左はしに0が入らないことなど\nほかのルールは遊び方にあります",
    },
  },
  start: () =>
    createBoardState(createInitialFukumenzanState(FUKUMENZAN_TUTORIAL_PROBLEM)),
  goal: () =>
    createBoardState({
      placedDigits: solution,
      candidateDigits: solution.map(() => []),
    }),
  perform,
  describeViolation,
};

export const _private = {
  solution,
  createKnowledge,
  readColumn,
  findDecidedLetters,
  findCandidateReading,
  readLetterCandidates,
};
