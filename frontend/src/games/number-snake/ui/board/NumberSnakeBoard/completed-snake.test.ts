import { parseNumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import { createCompletedSnake } from "@/games/number-snake/ui/board/NumberSnakeBoard/completed-snake";

describe("createCompletedSnake", () => {
  describe("曲がり角のある盤面の場合", () => {
    const numbers = parseNumberSnakeNumbers(["1 2", "4 3"]);

    test("1から最後の数字まで、角の内側を通る1本の胴にすること", () => {
      const { path } = createCompletedSnake(2, numbers);

      expect(path).toBe(
        "M50 50L125 50Q150 50 150 75L150 125Q150 150 125 150L50 150",
      );
    });

    test("数字の所までの長さを、角を丸めた分だけ、マスの間隔より短く刻むこと", () => {
      const { distances } = createCompletedSnake(2, numbers);
      const steps = distances
        .slice(1)
        .map((distance, index) => distance - (distances[index] ?? 0));

      expect(distances[0]).toBe(0);
      expect(steps.every((step) => step > 80 && step < 100)).toBe(true);
    });

    test("数字を、曲がり角でだけ胴のまん中へ寄せること", () => {
      const { numberOffsets } = createCompletedSnake(2, numbers);

      expect(numberOffsets).toEqual([
        { x: 0, y: 0 },
        { x: -6.25, y: 6.25 },
        { x: -6.25, y: -6.25 },
        { x: 0, y: 0 },
      ]);
    });
  });

  const crossingCases = [
    ["斜めの胴が交わる盤面では、後から通る胴", ["1 4", "3 2"], [3]],
    ["交わらない盤面では、どの胴も", ["1 2", "3 4"], []],
  ] as const;

  test.each(crossingCases)(
    "%sを上に描き直すこと（番号は上を通る胴の小さい方の数字）",
    (_, rows, expected) => {
      const { crossings } = createCompletedSnake(
        2,
        parseNumberSnakeNumbers(rows),
      );

      expect(crossings.map(({ number }) => number)).toEqual(expected);
    },
  );
});
