import {
  createNurikabeNearProblemIndex,
  getNurikabeSymmetryKey,
} from "@/games/nurikabe/problem/generation/symmetry";
import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";

describe("getNurikabeSymmetryKey", () => {
  const problem = parseNurikabeClueRows(["3..", "...", ".1."]);

  test.each([
    ["90度回した問題", ["...", "1..", "..3"]],
    ["左右を反転した問題", ["..3", "...", ".1."]],
    ["対角線で反転した問題", ["3..", "..1", "..."]],
  ])("%sと同じキーになること", (_, rows) => {
    const key = getNurikabeSymmetryKey(parseNurikabeClueRows(rows));

    expect(key).toBe(getNurikabeSymmetryKey(problem));
  });

  test("数字の置き方が違う問題とは別のキーになること", () => {
    const key = getNurikabeSymmetryKey(
      parseNurikabeClueRows(["3..", ".1.", "..."]),
    );

    expect(key).not.toBe(getNurikabeSymmetryKey(problem));
  });
});

describe("createNurikabeNearProblemIndex", () => {
  const problem = parseNurikabeClueRows(["3...", "....", "..1.", "...2"]);

  test.each([
    ["数字を1つ別のマスへ動かした問題", ["3...", "....", ".1..", "...2"], true],
    [
      "90度回してから数字を1つ動かした問題",
      ["...3", ".1..", "....", "2..."],
      true,
    ],
    [
      "数字を2つ別のマスへ動かした問題",
      ["..3.", "....", ".1..", "...2"],
      false,
    ],
  ] as const)("%sを近いとみなすかが %s であること", (_, rows, near) => {
    const index = createNurikabeNearProblemIndex();
    index.add(problem);

    const found = index.hasNear(parseNurikabeClueRows(rows));

    expect(found).toBe(near);
  });
});
