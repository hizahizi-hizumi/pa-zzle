import {
  createCrinkledOutlinePath,
  createStraightOutlinePath,
} from "@/games/packing-puzzle/ui/board/cell-outline";

function toCells(rows: readonly string[]) {
  return rows.flatMap((text, row) =>
    [...text].flatMap((mark, column) =>
      mark === "o" ? [{ row, column }] : [],
    ),
  );
}

describe("createStraightOutlinePath", () => {
  test("外周の曲がり角だけを、内側へずらした点でつなぐこと", () => {
    const path = createStraightOutlinePath(toCells(["o.", "oo"]), 0.25);

    expect(path).toBe(
      "M0.25 0.25L0.75 0.25L0.75 1.25L1.75 1.25L1.75 1.75L0.25 1.75Z",
    );
  });

  test("穴の周りを、マスのある側へずらした別の輪にすること", () => {
    const path = createStraightOutlinePath(toCells(["ooo", "o.o", "ooo"]), 0.1);

    expect(path.split("M").slice(1)).toEqual([
      "0.1 0.1L2.9 0.1L2.9 2.9L0.1 2.9Z",
      expect.stringContaining("0.9 0.9"),
    ]);
  });

  test("角だけで触れるマスを、マスごとの輪に分けること", () => {
    const path = createStraightOutlinePath(toCells(["o.", ".o"]), 0.1);

    expect(path).toBe(
      "M0.1 0.1L0.9 0.1L0.9 0.9L0.1 0.9ZM1.1 1.1L1.9 1.1L1.9 1.9L1.1 1.9Z",
    );
  });
});

describe("createCrinkledOutlinePath", () => {
  test("どの辺も弧で割り切り、始めの角へ戻ること", () => {
    const path = createCrinkledOutlinePath(toCells(["o"]), 0, 0.5);

    expect(path.match(/A/g)).toHaveLength(8);
    expect(path).toMatch(/^M0 0A.* 0 0Z$/);
  });
});
