import {
  _private,
  chooseShikakuWrapIndex,
  SHIKAKU_WRAP_COUNT,
} from "@/games/shikaku/puzzle/wrapping";

const { areShikakuRectanglesAdjacent } = _private;

const wrapped = { top: 1, left: 1, height: 1, width: 7 };

describe("areShikakuRectanglesAdjacent", () => {
  const cases = [
    ["上の辺で接する", { top: 0, left: 7, height: 1, width: 3 }, true],
    ["左の辺で接する", { top: 0, left: 0, height: 3, width: 1 }, true],
    ["角だけで触れる", { top: 2, left: 8, height: 1, width: 1 }, false],
    ["1マス離れた", { top: 3, left: 1, height: 1, width: 7 }, false],
  ] as const;

  test.each(cases)("%s 四角を判定すること", (_, other, expected) => {
    const result = areShikakuRectanglesAdjacent(wrapped, other);

    expect(result).toBe(expected);
  });
});

describe("chooseShikakuWrapIndex", () => {
  /** `wrapped` の上に、左から順に1マス幅の四角を並べる。 */
  function lineUpAbove(wrapIndices: readonly (number | null)[]) {
    return wrapIndices.map((wrapIndex, column) => ({
      top: 0,
      left: 1 + column,
      height: 1,
      width: 1,
      wrapIndex,
    }));
  }

  const everyWrap = Array.from({ length: SHIKAKU_WRAP_COUNT }, (_, i) => i);
  const cases = [
    ["接する包みが無い", [], 0],
    ["0と2の包みに接する", [0, 2], 1],
    ["包んでいない四角に接する", [null], 0],
    ["すべての種類に接し、0だけ2つに接する", [...everyWrap, 0], 1],
  ] as const;

  test.each(cases)(
    "%s 四角の包みの種類を選ぶこと",
    (_, wrapIndices, expected) => {
      const result = chooseShikakuWrapIndex(lineUpAbove(wrapIndices), wrapped);

      expect(result).toBe(expected);
    },
  );
});
