import { getPieceAccessibleName } from "@/games/tangram/ui/board/piece-accessible-name";

describe("getPieceAccessibleName", () => {
  const cases = [
    ["1枚だけの形", 4, false, "正方形 手元"],
    ["同じ形の2枚目", 1, true, "大きい三角形2 影の上"],
  ] as const;

  test.each(cases)(
    "%sを読み上げる名前を返すこと",
    (_, index, placed, expected) => {
      const name = getPieceAccessibleName(index, placed);

      expect(name).toBe(expected);
    },
  );
});
