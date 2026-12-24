import type { TentsCellView } from "@/games/tents/session/session";
import {
  getTentsCellAccessibleName,
  getTentsLineAccessibleName,
} from "@/games/tents/ui/board/accessible-name";

describe("getTentsCellAccessibleName", () => {
  const cases: [TentsCellView, string][] = [
    [{ square: "ground", placement: null, violations: [] }, "1行2列 空き地"],
    [
      {
        square: "ground",
        placement: "tent",
        violations: ["touching", "treeless"],
      },
      "1行2列 テント くっついている 隣に木が無い",
    ],
    [
      { square: "tree", placement: null, violations: ["blocked"] },
      "1行2列 木 ふさがっている",
    ],
  ];

  test.each(cases)(
    "%o を位置・中身・知らせの順に読むこと",
    (view, expected) => {
      const name = getTentsCellAccessibleName({ row: 0, column: 1 }, view);

      expect(name).toBe(expected);
    },
  );
});

describe("getTentsLineAccessibleName", () => {
  const cases = [
    ["row", "short", "3行目 テント2 足りない"],
    ["column", "over", "3列目 テント2 数字より多い"],
  ] as const;

  test.each(cases)(
    "%s の外の数字と、張ったテントの数との比べ %s を読むこと",
    (axis, state, expected) => {
      const name = getTentsLineAccessibleName(axis, 2, { tentCount: 2, state });

      expect(name).toBe(expected);
    },
  );
});
