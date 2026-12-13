export type FukumenzanEquation = {
  addends: readonly string[];
  result: string;
};

export const FUKUMENZAN_EQUATION_LIMITS = {
  minimumAddendCount: 2,
  maximumAddendCount: 3,
  maximumResultLength: 7,
  maximumLetterCount: 10,
} as const;

export type FukumenzanColumn = {
  addendLetters: readonly number[];
  resultLetter: number;
};

export type FukumenzanEquationStructure = {
  letters: readonly string[];
  leadingLetters: readonly number[];
  columns: readonly FukumenzanColumn[];
};

function listWords({ addends, result }: FukumenzanEquation): string[] {
  return [...addends, result];
}

export function listFukumenzanLetters(
  equation: FukumenzanEquation,
): readonly string[] {
  return [...new Set(listWords(equation).join(""))];
}

export function getFukumenzanEquationStructure(
  equation: FukumenzanEquation,
): FukumenzanEquationStructure {
  const letters = listFukumenzanLetters(equation);
  const letterIndices = new Map(
    letters.map((letter, index) => [letter, index]),
  );
  function indexOf(letter: string): number {
    return letterIndices.get(letter)!;
  }

  const leadingLetters = [
    ...new Set(
      listWords(equation)
        .filter((word) => word.length > 1)
        .map((word) => indexOf(word[0]!)),
    ),
  ].sort((left, right) => left - right);

  const { addends, result } = equation;
  const columns = Array.from(
    { length: result.length },
    (_, place): FukumenzanColumn => ({
      addendLetters: addends
        .filter((addend) => addend.length > place)
        .map((addend) => indexOf(addend[addend.length - 1 - place]!)),
      resultLetter: indexOf(result[result.length - 1 - place]!),
    }),
  );

  return { letters, leadingLetters, columns };
}

/**
 * 盤面に描ける形かを確かめる。答えは、足す数のいちばん長いものと同じか1桁長い（3つまでの足し算の繰り上がりは1桁に収まる）。
 * 解があるか・一意かは探索を要するので、ここでは確かめない。
 */
export function assertFukumenzanEquation(equation: FukumenzanEquation): void {
  const { addends, result } = equation;
  const {
    minimumAddendCount,
    maximumAddendCount,
    maximumResultLength,
    maximumLetterCount,
  } = FUKUMENZAN_EQUATION_LIMITS;
  if (
    addends.length < minimumAddendCount ||
    addends.length > maximumAddendCount
  ) {
    throw new RangeError(
      `Fukumenzan equation must have ${minimumAddendCount} to ${maximumAddendCount} addends`,
    );
  }
  if (listWords(equation).some((word) => !/^[A-Z]+$/.test(word))) {
    throw new RangeError("Fukumenzan equation words must be uppercase letters");
  }
  const longestAddendLength = Math.max(
    ...addends.map((addend) => addend.length),
  );
  if (
    result.length > maximumResultLength ||
    result.length < longestAddendLength ||
    result.length > longestAddendLength + 1
  ) {
    throw new RangeError(
      `Fukumenzan result must be up to ${maximumResultLength} letters and as long as the longest addend or one letter longer`,
    );
  }
  if (listFukumenzanLetters(equation).length > maximumLetterCount) {
    throw new RangeError(
      `Fukumenzan equation must use at most ${maximumLetterCount} letters`,
    );
  }
}
