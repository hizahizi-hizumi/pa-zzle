import type { FukumenzanSelection } from "@/games/fukumenzan/play/use-fukumenzan-play";
import type { FukumenzanEquation } from "@/games/fukumenzan/puzzle/equation";
import {
  getFukumenzanEquationStructure,
  listFukumenzanLetters,
} from "@/games/fukumenzan/puzzle/equation";
import {
  isFukumenzanSolved,
  listFukumenzanLeadingZeroLetters,
  listFukumenzanMiscalculatedColumns,
} from "@/games/fukumenzan/puzzle/rules";
import type { FukumenzanPuzzleState } from "@/games/fukumenzan/puzzle/state";
import {
  placeFukumenzanDigit,
  returnFukumenzanDigit,
  toggleFukumenzanCross,
} from "@/games/fukumenzan/puzzle/transitions";
import type { FukumenzanCardDrag } from "@/games/fukumenzan/ui/board/use-fukumenzan-input";
import {
  type FukumenzanExampleMove,
  type FukumenzanExampleTarget,
  type FukumenzanExampleVerdict,
  type FukumenzanHowToPlayExample,
  getExampleProblem,
  howToPlayProblem,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-definitions";

export function getExampleLetterIndex(
  problem: FukumenzanEquation,
  letter: string,
): number {
  const index = listFukumenzanLetters(problem).indexOf(letter);
  if (index < 0) {
    throw new RangeError(`Fukumenzan example letter is missing: ${letter}`);
  }
  return index;
}

export function createExamplePuzzleState(
  example: Pick<FukumenzanHowToPlayExample, "problem" | "placed" | "crossed">,
): FukumenzanPuzzleState {
  const letters = listFukumenzanLetters(getExampleProblem(example));
  return {
    placedDigits: letters.map((letter) => example.placed[letter] ?? null),
    crossedDigits: letters.map((letter) => example.crossed?.[letter] ?? []),
  };
}

function isSameState(
  left: FukumenzanPuzzleState,
  right: FukumenzanPuzzleState,
): boolean {
  return (
    left.placedDigits.every(
      (digit, letter) => digit === right.placedDigits[letter],
    ) &&
    left.crossedDigits.every(
      (digits, letter) => digits.join() === right.crossedDigits[letter]?.join(),
    )
  );
}

export function isExampleChanged(
  example: FukumenzanHowToPlayExample,
  state: FukumenzanPuzzleState,
): boolean {
  return !isSameState(createExamplePuzzleState(example), state);
}

/** 例の今の入力の姿。盤面のほかに、選んでいる物・運んでいる札・メモの切り替え。 */
export type FukumenzanExampleInput = {
  selection: FukumenzanSelection;
  drag: FukumenzanCardDrag | null;
  notesMode: boolean;
};

function isSelected(
  problem: FukumenzanEquation,
  target: FukumenzanExampleTarget,
  selection: FukumenzanSelection,
): boolean {
  if (target.kind === "notes") {
    return false;
  }
  return target.kind === "letter"
    ? selection?.kind === "letter" &&
        selection.letter === getExampleLetterIndex(problem, target.letter)
    : selection?.kind === "card" && selection.digit === target.digit;
}

function isDragged(
  problem: FukumenzanEquation,
  target: FukumenzanExampleTarget,
  drag: FukumenzanCardDrag,
): boolean {
  if (target.kind === "notes") {
    return false;
  }
  return target.kind === "letter"
    ? drag.fromLetter === getExampleLetterIndex(problem, target.letter)
    : drag.fromLetter === null && drag.digit === target.digit;
}

/**
 * 手を打った後の盤面。本番の入力が同じ手で呼ぶ遷移で求める。選ぶ・選ぶのをやめる・メモを押す手は盤面を変えない。
 * 文字から札への手は、文字に入っている札なら元の所へ戻し、ほかの札ならその札を文字に入れる。
 */
function applyExampleMove(
  problem: FukumenzanEquation,
  state: FukumenzanPuzzleState,
  move: FukumenzanExampleMove,
): FukumenzanPuzzleState {
  if (!("to" in move)) {
    return state;
  }
  const { from, to } = move;
  if (from.kind === "notes" || to.kind === "notes") {
    throw new RangeError(
      "Fukumenzan notes toggle has no move to another target",
    );
  }
  if (move.gesture === "toggle") {
    if (from.kind !== "letter" || to.kind !== "card") {
      throw new RangeError(
        "Fukumenzan toggle move goes from a letter to a card",
      );
    }
    return toggleFukumenzanCross(
      state,
      getExampleLetterIndex(problem, from.letter),
      to.digit,
    );
  }
  if (from.kind === "letter" && to.kind === "card") {
    const letter = getExampleLetterIndex(problem, from.letter);
    return state.placedDigits[letter] === to.digit
      ? returnFukumenzanDigit(state, letter)
      : placeFukumenzanDigit(state, letter, to.digit);
  }
  if (to.kind !== "letter") {
    throw new RangeError("Fukumenzan card move goes to a letter");
  }
  const digit =
    from.kind === "card"
      ? from.digit
      : state.placedDigits[getExampleLetterIndex(problem, from.letter)];
  if (digit === null || digit === undefined) {
    throw new RangeError(
      "Fukumenzan example moves a card from an empty letter",
    );
  }
  return placeFukumenzanDigit(
    state,
    getExampleLetterIndex(problem, to.letter),
    digit,
  );
}

/**
 * 例が見せる手をどこまで打ったか。盤面が手を打っていった途中の形のどれかで、その手の前の手が選ぶ手なら選んだまま、
 * メモを押す手ならメモがオンのままのときの、打ち終えた手の数。手の道から外れていれば `null`。
 * 選ぶのをやめる手の後は、選ぶ前と同じ姿なので、最初の手の前に数える。
 */
export function findExampleStep(
  example: FukumenzanHowToPlayExample,
  state: FukumenzanPuzzleState,
  {
    selection,
    notesMode,
  }: Pick<FukumenzanExampleInput, "selection" | "notesMode">,
): number | null {
  const problem = getExampleProblem(example);
  const { moves } = example;
  const states = [createExamplePuzzleState(example)];
  for (const move of moves) {
    states.push(applyExampleMove(problem, states[states.length - 1]!, move));
  }
  for (let step = moves.length; step >= 0; step -= 1) {
    const previous = moves[step - 1];
    if (
      isSameState(states[step]!, state) &&
      previous?.gesture !== "deselect" &&
      (previous?.gesture !== "select" ||
        isSelected(problem, previous.from, selection)) &&
      (previous?.gesture !== "press" || notesMode)
    ) {
      return step;
    }
  }
  return null;
}

/** 札と文字の間の手か。文字から文字・札から札の手、メモの切り替えを押す手は含めない。 */
function isLetterCardPair(
  move: FukumenzanExampleMove & { to: FukumenzanExampleTarget },
): boolean {
  const kinds = [move.from.kind, move.to.kind];
  return kinds.includes("letter") && kinds.includes("card");
}

/**
 * 1つの手の、次に押す所。押すか運ぶ手は、1つ目を押して選んでも運び始めても2つ目へ進める。札と文字の間の手は、
 * 2つ目を先に押して選んでも1つ目を示す。運んでいる間は、運んでいる札の元の所の手がかりを消して落とし先を示す。
 * 手を始める所は、何も選んでいないか、前の手で選んだ物を選んだままのときに示す。
 */
function findMoveHint(
  problem: FukumenzanEquation,
  move: FukumenzanExampleMove,
  heldSelection: FukumenzanExampleTarget | null,
  { selection, drag, notesMode }: FukumenzanExampleInput,
): FukumenzanExampleTarget | null {
  if (!("to" in move)) {
    if (move.gesture === "press") {
      return notesMode || drag !== null ? null : move.from;
    }
    return move.gesture === "select"
      ? selection === null && drag === null
        ? move.from
        : null
      : drag === null && isSelected(problem, move.from, selection)
        ? move.from
        : null;
  }
  if (drag !== null) {
    return move.gesture === "tap-or-drag" && isDragged(problem, move.from, drag)
      ? move.to
      : null;
  }
  if (isSelected(problem, move.from, selection)) {
    return move.to;
  }
  // 札と文字の間の手は、どちらを先に押しても同じ手になるので、2つ目を先に選んだら1つ目を示す。
  if (isLetterCardPair(move) && isSelected(problem, move.to, selection)) {
    return move.from;
  }
  const idle =
    selection === null ||
    (heldSelection !== null && isSelected(problem, heldSelection, selection));
  return idle ? move.from : null;
}

/**
 * 次に押す所。触る前の姿から例の手を順に打っていく途中でだけ示し、手を打ち終えたら消す。
 * 付け外しの手は、1つ目を選んでいる間、付けた後も2つ目を示し続ける。
 */
export function findExampleHint(
  example: FukumenzanHowToPlayExample,
  state: FukumenzanPuzzleState,
  input: FukumenzanExampleInput,
): FukumenzanExampleTarget | null {
  const problem = getExampleProblem(example);
  const { moves } = example;
  const step = findExampleStep(example, state, input);
  if (step === null || step === moves.length) {
    const last = moves.at(-1);
    return last?.gesture === "toggle" &&
      input.drag === null &&
      isSelected(problem, last.from, input.selection)
      ? last.to
      : null;
  }
  const previous = moves[step - 1];
  return findMoveHint(
    problem,
    moves[step]!,
    previous?.gesture === "select" ? previous.from : null,
    input,
  );
}

/** 判定。埋まるまで決まらない間は `incomplete`。 */
export type FukumenzanExampleJudgement =
  | "allowed"
  | "disallowed"
  | "incomplete";

/** 足し算の例で、合うと言うまでに埋める桁。一の位と十の位。 */
const SUM_JUDGED_COLUMN_COUNT = 2;

/**
 * 今の盤面の判定。どちらも本番の知らせと同じ関数で求める。
 * - 先頭の0: 先頭の文字のどれかが0ならできない。先頭の文字が全部埋まって0が無ければできる。
 * - 足し算: 本番が計算違いの印を付ける桁が1つでもあれば合わない。印が無く、一の位と十の位が埋まっていれば合う。
 */
export function judgeExample(
  verdict: FukumenzanExampleVerdict,
  state: FukumenzanPuzzleState,
  problem: FukumenzanEquation = howToPlayProblem,
): FukumenzanExampleJudgement {
  const { leadingLetters, columns } = getFukumenzanEquationStructure(problem);
  if (verdict === "leading-zero") {
    if (listFukumenzanLeadingZeroLetters(problem, state).length > 0) {
      return "disallowed";
    }
    return leadingLetters.every((letter) => state.placedDigits[letter] !== null)
      ? "allowed"
      : "incomplete";
  }
  if (listFukumenzanMiscalculatedColumns(problem, state).length > 0) {
    return "disallowed";
  }
  return columns
    .slice(0, SUM_JUDGED_COLUMN_COUNT)
    .every(({ addendLetters, resultLetter }) =>
      [...addendLetters, resultLetter].every(
        (letter) => state.placedDigits[letter] !== null,
      ),
    )
    ? "allowed"
    : "incomplete";
}

/** 例が教えるルールとは別のルールの印が盤面に出ているときに、判定の下に添えるわけ。出ていなければ `undefined`。 */
export function describeOtherRuleMark(
  verdict: FukumenzanExampleVerdict,
  state: FukumenzanPuzzleState,
  problem: FukumenzanEquation = howToPlayProblem,
): string | undefined {
  if (verdict === "leading-zero") {
    return listFukumenzanMiscalculatedColumns(problem, state).length > 0
      ? "足し算の合わない桁に赤い線が出ています"
      : undefined;
  }
  return listFukumenzanLeadingZeroLetters(problem, state).length > 0
    ? "いちばん左の0が赤くなっています"
    : undefined;
}

/** 桁の呼び名。一の位から順に並べる。 */
const placeNames = ["一", "十", "百", "千", "万"] as const;

/**
 * 例が教えるルールで ✕ になったわけ。✕ が「入れられない」と読まれないよう、どこがルールに合わないかを言う。✕ でなければ `undefined`。
 * 足し算は、本番が線を引いた桁を左から全部言う。
 */
export function describeRuleReason(
  verdict: FukumenzanExampleVerdict,
  state: FukumenzanPuzzleState,
  problem: FukumenzanEquation = howToPlayProblem,
): string | undefined {
  if (judgeExample(verdict, state, problem) !== "disallowed") {
    return undefined;
  }
  if (verdict === "leading-zero") {
    return "いちばん左が0";
  }
  const places = listFukumenzanMiscalculatedColumns(problem, state)
    .toReversed()
    .map((place) => placeNames[place]);
  return `${places.join("・")}の位が合わない`;
}

/** 桁の足し算の項と和。足す数の文字のどれかが空なら `null`。 */
function sumColumn(
  problem: FukumenzanEquation,
  state: FukumenzanPuzzleState,
  place: number,
  carry: number,
): { terms: number[]; total: number } | null {
  const column = getFukumenzanEquationStructure(problem).columns[place];
  const digits = (column?.addendLetters ?? []).map(
    (letter) => state.placedDigits[letter] ?? null,
  );
  if (digits.length === 0 || digits.some((digit) => digit === null)) {
    return null;
  }
  const terms = [...(digits as number[]), ...(carry > 0 ? [carry] : [])];
  return { terms, total: terms.reduce((sum, term) => sum + term, 0) };
}

/**
 * 繰り上がりが2になる例の下の言葉。どの手を打っても、その盤面の一の位と十の位の足し算を言う。
 * 十の位が埋まれば十の位の足し算と、合うか（解けたらそのこと）を、まだなら一の位の足し算と繰り上がりを言う。
 * 一の位も埋まっていなければ `undefined`。
 */
export function describeCarrySum(
  state: FukumenzanPuzzleState,
  problem: FukumenzanEquation,
): string | undefined {
  const ones = sumColumn(problem, state, 0, 0);
  if (ones === null) {
    return undefined;
  }
  const miscalculated = listFukumenzanMiscalculatedColumns(problem, state);
  const carry = Math.floor(ones.total / 10);
  const tens = sumColumn(problem, state, 1, carry);
  if (tens === null) {
    const outcome = miscalculated.includes(0)
      ? "合わない"
      : carry > 0
        ? `${carry}繰り上がる`
        : "合う";
    return `一の位は ${ones.terms.join("+")}=${ones.total} で${outcome}`;
  }
  const terms = `${tens.terms.join("+")}=${tens.total}`;
  if (miscalculated.includes(1)) {
    return `十の位は ${terms} で合わない`;
  }
  return isFukumenzanSolved(problem, state)
    ? `十の位も ${terms} で合って解けた`
    : `十の位は ${terms} で合う`;
}
