import { type DifficultyLevel, difficultyLevels } from "@/games/difficulty";
import { countFukumenzanLevelSplits } from "@/games/fukumenzan/difficulty";
import researchCases from "@/games/fukumenzan/problem/generation/research-difficulty-cases.json";
import { fukumenzanGuideExampleProblems } from "@/games/fukumenzan/problem/guide-examples";
import {
  createFukumenzanProblemIdentity,
  getFukumenzanSameProblemKey,
  parseFukumenzanEquation,
} from "@/games/fukumenzan/problem/problem";
import {
  decodeFukumenzanPoolProblem,
  findFukumenzanPoolEntry,
  findFukumenzanPoolEntryByProblemId,
  findFukumenzanPoolProblemFeatures,
  getFukumenzanPoolSplitCount,
  listFukumenzanPoolEntries,
  listFukumenzanPoolProblemIds,
  measureFukumenzanProblemFeatures,
  toFukumenzanPooledProblem,
} from "@/games/fukumenzan/problem/problem-pool";
import {
  type FukumenzanEquation,
  getFukumenzanEquationStructure,
} from "@/games/fukumenzan/puzzle/equation";
import { isFukumenzanSolved } from "@/games/fukumenzan/puzzle/rules";
import {
  type FukumenzanDigit,
  type FukumenzanPuzzleState,
  fukumenzanDigits,
} from "@/games/fukumenzan/puzzle/state";
import { createProblemId } from "@/games/problem-id";

/**
 * 解を数える探索。一の位の桁から順に出た文字へ違う数字を割り当て、全部の文字が埋まったら規則で確かめる。
 * 途中では、一の位から続いて埋まった桁の足し算が合わない割り当てだけを打ち切る。
 */
function countSolutions(equation: FukumenzanEquation, limit: number): number {
  const { letters, columns } = getFukumenzanEquationStructure(equation);
  const columnLetters = columns.map(({ addendLetters, resultLetter }) => [
    ...addendLetters,
    resultLetter,
  ]);
  const order = [...new Set(columnLetters.flat())];
  // 一の位から続いて埋まった桁だけを確かめる。前の桁の繰り上がりが決まらない桁は確かめられないので、
  // 埋まっていない桁より上は、その桁が埋まるまで確かめない。
  const filledColumnCounts = order.map((_, depth) => {
    const assigned = new Set(order.slice(0, depth + 1));
    const firstUnfilled = columnLetters.findIndex(
      (column) => !column.every((letter) => assigned.has(letter)),
    );
    return firstUnfilled === -1 ? columns.length : firstUnfilled;
  });
  const placed: FukumenzanDigit[] = letters.map(() => 0);
  const candidateDigits = letters.map(() => []);
  const incomingCarries = columns.map(() => 0);
  let usedDigits = 0;
  let count = 0;

  function columnAgrees(place: number): boolean {
    const { addendLetters, resultLetter } = columns[place]!;
    const total = addendLetters.reduce(
      (sum, letter) => sum + placed[letter]!,
      incomingCarries[place]!,
    );
    if (
      total % 10 !== placed[resultLetter] ||
      (place === columns.length - 1 && total >= 10)
    ) {
      return false;
    }
    if (place + 1 < columns.length) {
      incomingCarries[place + 1] = Math.floor(total / 10);
    }
    return true;
  }

  function search(depth: number, filledColumnCount: number): void {
    if (count >= limit) return;
    if (depth === order.length) {
      const state: FukumenzanPuzzleState = {
        placedDigits: [...placed],
        candidateDigits,
      };
      if (isFukumenzanSolved(equation, state)) count += 1;
      return;
    }
    const letter = order[depth]!;
    const nextFilledColumnCount = filledColumnCounts[depth]!;
    for (const digit of fukumenzanDigits) {
      if ((usedDigits >> digit) & 1) continue;
      placed[letter] = digit;
      usedDigits |= 1 << digit;
      let agrees = true;
      for (
        let place = filledColumnCount;
        agrees && place < nextFilledColumnCount;
        place += 1
      ) {
        agrees = columnAgrees(place);
      }
      if (agrees) search(depth + 1, nextFilledColumnCount);
      usedDigits &= ~(1 << digit);
    }
  }

  search(0, 0);
  return count;
}

const levels = difficultyLevels.map(({ id }) => id);
const entries = levels.flatMap((difficulty) =>
  listFukumenzanPoolEntries(difficulty).map(
    (entry) => [difficulty, entry, decodeFukumenzanPoolProblem(entry)] as const,
  ),
);
const poolProblemKeys = entries.map(([, , problem]) =>
  getFukumenzanSameProblemKey(problem),
);

describe("listFukumenzanPoolEntries", () => {
  test.each(levels)("レベル %s に500問の問題があること", (difficulty) => {
    const levelEntries = listFukumenzanPoolEntries(difficulty);

    expect(levelEntries).toHaveLength(500);
  });

  test.each(levels)(
    "レベル %s の全問が、盤面に描ける一意解の問題であること",
    (difficulty) => {
      const notUnique = entries
        .filter(
          ([entryDifficulty, , problem]) =>
            entryDifficulty === difficulty && countSolutions(problem, 2) !== 1,
        )
        .map(([, entry]) => entry);

      expect(notUnique).toEqual([]);
    },
  );

  test("同じ問題がレベルをまたいでも重ならないこと", () => {
    const keyCount = new Set(poolProblemKeys).size;

    expect(keyCount).toBe(poolProblemKeys.length);
  });
});

describe("遊び方とチュートリアルの例の式", () => {
  const exampleKeys = Object.values(fukumenzanGuideExampleProblems).map(
    getFukumenzanSameProblemKey,
  );
  test("問題集に同じ問題が無いこと", () => {
    const included = exampleKeys.filter((key) => poolProblemKeys.includes(key));

    expect(included).toEqual([]);
  });

  test.each(Object.entries(fukumenzanGuideExampleProblems))(
    "%s の例の式が一意解であること",
    (_, example) => {
      const solutionCount = countSolutions(example, 2);

      expect(solutionCount).toBe(1);
    },
  );
});

describe("findFukumenzanPoolEntryByProblemId", () => {
  const [difficulty, entry, problem] = entries[0]!;
  const problemId = createProblemId(createFukumenzanProblemIdentity(problem));
  const otherDifficulty: DifficultyLevel = difficulty === "1" ? "2" : "1";

  test("問題 ID からその難易度の問題を引けること", () => {
    const found = findFukumenzanPoolEntryByProblemId(difficulty, problemId);

    expect(found).toBe(entry);
  });

  test("別の難易度の ID には null を返すこと", () => {
    const found = findFukumenzanPoolEntryByProblemId(
      otherDifficulty,
      problemId,
    );

    expect(found).toBeNull();
  });
});

describe("findFukumenzanPoolEntry", () => {
  const entry = listFukumenzanPoolEntries("5")[0]!;
  const identity = createFukumenzanProblemIdentity(
    decodeFukumenzanPoolProblem(entry),
  );
  const unknownIdentity = createFukumenzanProblemIdentity({
    addends: ["AB", "CD"],
    result: "EF",
  });

  test("identity の式の問題とそのレベルを引けること", () => {
    const found = findFukumenzanPoolEntry(identity);

    expect(found).toEqual({ difficulty: "5", entry });
  });

  test("問題集に無い identity には null を返すこと", () => {
    const found = findFukumenzanPoolEntry(unknownIdentity);

    expect(found).toBeNull();
  });
});

describe("getFukumenzanPoolSplitCount", () => {
  test.each(levels)(
    "レベル %s の場合分けの回数が、レベルの読みの段の回数と同じであること",
    (difficulty) => {
      const splitCount = getFukumenzanPoolSplitCount(difficulty);

      expect(splitCount).toBe(countFukumenzanLevelSplits(difficulty));
    },
  );
});

describe("toFukumenzanPooledProblem", () => {
  test("作業の量に、問題の文字の数とレベルの場合分けの回数を持つこと", () => {
    const pooled = toFukumenzanPooledProblem("4", "MBM+DFM=MMLB");

    expect(pooled.workload).toEqual({
      letterCount: 5,
      letterCellCount: 10,
      splitCount: 1,
    });
  });
});

describe("listFukumenzanPoolProblemIds", () => {
  test("全レベルの問題 ID が重ならないこと", () => {
    const ids = levels.flatMap((difficulty) =>
      listFukumenzanPoolProblemIds(difficulty),
    );

    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("measureFukumenzanProblemFeatures", () => {
  test.each([
    // 一の位 V N T T・十の位 N F T V・百の位 N U N F・千の位 N。縦に同じ文字がある桁は一の位と百の位。
    ["NNV+UFN+NTT=NFVT", { letterCount: 5, sameLetterColumnCount: 2 }],
    // 一の位 C B T C・十の位 K K K B・百の位 B W W E・千の位 B A W C・万の位 K E A・十万の位 A。
    ["KBBKC+EAWKB+WWKT=AACEBC", { letterCount: 7, sameLetterColumnCount: 3 }],
    // 一の位 K K H・十の位 Y T H・百の位 B K K・千の位 T。
    ["BYK+KTK=TKHH", { letterCount: 5, sameLetterColumnCount: 2 }],
  ])("%s の文字の種類と縦に同じ文字がある桁を数えること", (entry, expected) => {
    const features = measureFukumenzanProblemFeatures(
      decodeFukumenzanPoolProblem(entry),
    );

    expect(features).toEqual(expected);
  });

  test.each(researchCases.features)(
    "研究用の期待値の $equation で、図鑑の特徴が同じになること",
    ({ equation, letterCount, sameLetterColumnCount }) => {
      const features = measureFukumenzanProblemFeatures(
        parseFukumenzanEquation(equation)!,
      );

      expect(features).toEqual({ letterCount, sameLetterColumnCount });
    },
  );
});

describe("findFukumenzanPoolProblemFeatures", () => {
  test("問題集に無い ID には null を返すこと", () => {
    const features = findFukumenzanPoolProblemFeatures("1", "unknown");

    expect(features).toBeNull();
  });
});
