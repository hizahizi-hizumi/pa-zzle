import type { FukumenzanSelection } from "@/games/fukumenzan/play/fukumenzan-play-state";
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
  toggleFukumenzanCandidate,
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
  example: Pick<
    FukumenzanHowToPlayExample,
    "problem" | "placed" | "candidates"
  >,
): FukumenzanPuzzleState {
  const letters = listFukumenzanLetters(getExampleProblem(example));
  return {
    placedDigits: letters.map((letter) => example.placed[letter] ?? null),
    candidateDigits: letters.map(
      (letter) => example.candidates?.[letter] ?? [],
    ),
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
    left.candidateDigits.every(
      (digits, letter) =>
        digits.join() === right.candidateDigits[letter]?.join(),
    )
  );
}

export function isExampleChanged(
  example: FukumenzanHowToPlayExample,
  state: FukumenzanPuzzleState,
): boolean {
  return !isSameState(createExamplePuzzleState(example), state);
}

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
    return toggleFukumenzanCandidate(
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
      (previous?.gesture !== "press" || notesMode)
    ) {
      return step;
    }
  }
  return null;
}

function isLetterCardPair(
  move: FukumenzanExampleMove & { to: FukumenzanExampleTarget },
): boolean {
  const kinds = [move.from.kind, move.to.kind];
  return kinds.includes("letter") && kinds.includes("card");
}

function findMoveHint(
  problem: FukumenzanEquation,
  move: FukumenzanExampleMove,
  { selection, drag, notesMode }: FukumenzanExampleInput,
): FukumenzanExampleTarget | null {
  if (!("to" in move)) {
    return notesMode || drag !== null ? null : move.from;
  }
  if (drag !== null) {
    return (move.gesture === "tap-or-drag" || move.gesture === "drag") &&
      isDragged(problem, move.from, drag)
      ? move.to
      : null;
  }
  if (move.gesture === "drag") {
    return move.from;
  }
  if (isSelected(problem, move.from, selection)) {
    return move.to;
  }
  if (isLetterCardPair(move) && isSelected(problem, move.to, selection)) {
    return move.from;
  }
  return selection === null ? move.from : null;
}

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
  return findMoveHint(problem, moves[step]!, input);
}

export type FukumenzanExampleJudgement =
  | "allowed"
  | "disallowed"
  | "incomplete";

const SUM_JUDGED_COLUMN_COUNT = 2;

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
