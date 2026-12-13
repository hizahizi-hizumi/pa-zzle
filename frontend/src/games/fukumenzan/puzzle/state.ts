import {
  type FukumenzanEquation,
  listFukumenzanLetters,
} from "@/games/fukumenzan/puzzle/equation";

export const fukumenzanDigits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export type FukumenzanDigit = (typeof fukumenzanDigits)[number];

export type FukumenzanPuzzleState = {
  placedDigits: readonly (FukumenzanDigit | null)[];
  candidateDigits: readonly (readonly FukumenzanDigit[])[];
};

export function createInitialFukumenzanState(
  equation: FukumenzanEquation,
): FukumenzanPuzzleState {
  const letters = listFukumenzanLetters(equation);
  return {
    placedDigits: letters.map(() => null),
    candidateDigits: letters.map(() => []),
  };
}

export function isInitialFukumenzanState(
  state: FukumenzanPuzzleState,
): boolean {
  return (
    state.placedDigits.every((digit) => digit === null) &&
    state.candidateDigits.every((digits) => digits.length === 0)
  );
}
