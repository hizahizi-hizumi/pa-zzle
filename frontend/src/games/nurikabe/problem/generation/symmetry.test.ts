import {
  createNurikabeNearProblemIndex,
  getNurikabeSymmetryKey,
} from "@/games/nurikabe/problem/generation/symmetry";
import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";

describe("getNurikabeSymmetryKey", () => {
  const problem = parseNurikabeClueRows(["3..", "...", ".1."]);
  const symmetricCases = [
    ["90度回した", parseNurikabeClueRows(["...", "1..", "..3"])],
    ["左右を反転した", parseNurikabeClueRows(["..3", "...", ".1."])],
    ["対角線で反転した", parseNurikabeClueRows(["3..", "..1", "..."])],
  ] as const;
  const otherProblem = parseNurikabeClueRows(["3..", ".1.", "..."]);

  test.each(symmetricCases)(
    "%s問題と同じキーになること",
    (_, symmetricProblem) => {
      const key = getNurikabeSymmetryKey(problem);
      const symmetricKey = getNurikabeSymmetryKey(symmetricProblem);

      expect(symmetricKey).toBe(key);
    },
  );

  test("数字の置き方が違う問題とは別のキーになること", () => {
    const key = getNurikabeSymmetryKey(problem);
    const otherKey = getNurikabeSymmetryKey(otherProblem);

    expect(otherKey).not.toBe(key);
  });
});

describe("createNurikabeNearProblemIndex", () => {
  const cases = [
    [
      "数字を1つ別のマスへ動かした",
      true,
      parseNurikabeClueRows(["3...", "....", ".1..", "...2"]),
    ],
    [
      "90度回してから数字を1つ動かした",
      true,
      parseNurikabeClueRows(["...3", ".1..", "....", "2..."]),
    ],
    [
      "数字を2つ別のマスへ動かした",
      false,
      parseNurikabeClueRows(["..3.", "....", ".1..", "...2"]),
    ],
  ] as const;
  let index: ReturnType<typeof createNurikabeNearProblemIndex>;

  beforeEach(() => {
    index = createNurikabeNearProblemIndex();
    index.add(parseNurikabeClueRows(["3...", "....", "..1.", "...2"]));
  });

  test.each(cases)(
    "%s問題を近いとみなすかが %s であること",
    (_, expected, problem) => {
      const near = index.hasNear(problem);

      expect(near).toBe(expected);
    },
  );
});
