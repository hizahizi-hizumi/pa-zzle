import type {
  FukumenzanDigit,
  FukumenzanPuzzleState,
} from "@/games/fukumenzan/puzzle/state";

function assertLetter(state: FukumenzanPuzzleState, letter: number): void {
  if (!Number.isInteger(letter) || state.placedDigits[letter] === undefined) {
    throw new RangeError(`Fukumenzan letter is out of range: ${letter}`);
  }
}

export function placeFukumenzanDigit(
  state: FukumenzanPuzzleState,
  letter: number,
  digit: FukumenzanDigit,
): FukumenzanPuzzleState {
  assertLetter(state, letter);
  if (state.placedDigits[letter] === digit) {
    return state;
  }
  return {
    ...state,
    placedDigits: state.placedDigits.map((placed, index) =>
      index === letter ? digit : placed === digit ? null : placed,
    ),
  };
}

export function returnFukumenzanDigit(
  state: FukumenzanPuzzleState,
  letter: number,
): FukumenzanPuzzleState {
  assertLetter(state, letter);
  if (state.placedDigits[letter] === null) {
    return state;
  }
  return { ...state, placedDigits: state.placedDigits.with(letter, null) };
}

export function toggleFukumenzanCandidate(
  state: FukumenzanPuzzleState,
  letter: number,
  digit: FukumenzanDigit,
): FukumenzanPuzzleState {
  assertLetter(state, letter);
  if (state.placedDigits[letter] !== null) {
    return state;
  }
  const candidates = state.candidateDigits[letter]!;
  const toggled = candidates.includes(digit)
    ? candidates.filter((candidate) => candidate !== digit)
    : [...candidates, digit].sort((left, right) => left - right);
  return {
    ...state,
    candidateDigits: state.candidateDigits.with(letter, toggled),
  };
}
