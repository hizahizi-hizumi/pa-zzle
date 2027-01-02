import { readPegPosition } from "@/games/peg-solitaire/problem/generation/peg-position";
import { createPositionReader } from "@/games/peg-solitaire/problem/generation/position-reader";
import { decodePegSolitairePegs } from "@/games/peg-solitaire/problem/problem-pool";

describe("createPositionReader", () => {
  test("前の所で捨てた間違いの手と同じ手だけが残る所を、数えないこと", () => {
    // 6か所のどこでも、2行5列のペグを4行5列へ跳ばす手が間違いになる問題。
    const position = readPegPosition(
      decodePegSolitairePegs(".../..#/....#../.###..#/.#..#.#/.#./.#."),
    );

    const { burden } = createPositionReader().readThrough(position, 8);

    expect(burden.trapCount).toBe(2);
  });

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
      const before = reader.readThrough(position, 2).burden;
      reader.forgetIfFull();

      const after = reader.readThrough(position, 2).burden;

      expect(after).toEqual(before);
      expect(after).toEqual({
        heaviestReadPositionCount: 2,
        trapCount: 1,
        readPositionCount: 2,
      });
    });
  });
});
