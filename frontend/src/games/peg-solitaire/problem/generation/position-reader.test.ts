import { readPegPosition } from "@/games/peg-solitaire/problem/generation/peg-position";
import { createPositionReader } from "@/games/peg-solitaire/problem/generation/position-reader";
import { decodePegSolitairePegs } from "@/games/peg-solitaire/problem/problem-pool";

describe("createPositionReader", () => {
  /** 2つのまとまりは届き合わないが、左上のまとまりはまだ1回跳べる。 */
  const splitPosition = readPegPosition(
    decodePegSolitairePegs("##./.../......./......./......./.../#.#"),
  );
  const noticeCases = [
    ["届き合わないことに気づく人は、跳ぶ前に負けが見える", false, 0],
    ["跳べなくなって初めて気づく人は、1回跳んだ後に負けが見える", true, 1],
  ] as const;

  test.each(noticeCases)("%sこと", (_, noticesOnlyWhenStuck, expected) => {
    const lossDepth = createPositionReader({
      noticesOnlyWhenStuck,
    }).getLossDepth(splitPosition);

    expect(lossDepth).toBe(expected);
  });

  describe("目につく手が1回だけ間違いの問題の場合", () => {
    /** 読みの深さが2の問題。 */
    const position = readPegPosition(
      decodePegSolitairePegs(".../.../..#.#../#####../.##..../.../..."),
    );

    test("2手先まで読む人だけが、取り消さずに必ず1つにできること", () => {
      const reader = createPositionReader();
      const ratios = [0, 1, 2].map((depth) =>
        reader.measureClearRatio(position, "natural", depth),
      );

      expect(ratios[0]).toBeLessThan(1);
      expect(ratios[1]).toBeLessThan(1);
      expect(ratios[2]).toBe(1);
    });

    test("覚えた並びを忘れても、読みの量を同じに答えること", () => {
      const reader = createPositionReader();
      const before = reader.measureBurden(position, 2);
      reader.forgetIfFull();

      const after = reader.measureBurden(position, 2);

      expect(after).toEqual(before);
      expect(after).toEqual({
        heaviestReadPositionCount: 2,
        trapCount: 1,
        readPositionCount: 2,
      });
    });
  });
});
