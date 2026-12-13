import {
  type FukumenzanEquation,
  getFukumenzanEquationStructure,
} from "@/games/fukumenzan/puzzle/equation";
import type { FukumenzanPuzzleState } from "@/games/fukumenzan/puzzle/state";

export function listFukumenzanLeadingZeroLetters(
  equation: FukumenzanEquation,
  state: FukumenzanPuzzleState,
): readonly number[] {
  return getFukumenzanEquationStructure(equation).leadingLetters.filter(
    (letter) => state.placedDigits[letter] === 0,
  );
}

export function listFukumenzanMiscalculatedColumns(
  equation: FukumenzanEquation,
  state: FukumenzanPuzzleState,
): readonly number[] {
  const { columns } = getFukumenzanEquationStructure(equation);
  const miscalculated: number[] = [];
  let carry = 0;
  for (const [place, { addendLetters, resultLetter }] of columns.entries()) {
    const addendDigits = addendLetters.map(
      (letter) => state.placedDigits[letter],
    );
    const resultDigit = state.placedDigits[resultLetter];
    if (
      resultDigit === null ||
      resultDigit === undefined ||
      addendDigits.some((digit) => digit === null || digit === undefined)
    ) {
      break;
    }
    const total = addendDigits.reduce<number>(
      (sum, digit) => sum + digit!,
      carry,
    );
    const isLeftmost = place === columns.length - 1;
    if (total % 10 !== resultDigit || (isLeftmost && total >= 10)) {
      miscalculated.push(place);
    }
    carry = Math.floor(total / 10);
  }
  return miscalculated;
}

export function isFukumenzanSolved(
  equation: FukumenzanEquation,
  state: FukumenzanPuzzleState,
): boolean {
  return (
    state.placedDigits.every((digit) => digit !== null) &&
    listFukumenzanLeadingZeroLetters(equation, state).length === 0 &&
    listFukumenzanMiscalculatedColumns(equation, state).length === 0
  );
}
