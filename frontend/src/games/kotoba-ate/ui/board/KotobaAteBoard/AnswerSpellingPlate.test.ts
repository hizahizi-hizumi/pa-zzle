import { _private } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/AnswerSpellingPlate";

const { getPlateRowIndex } = _private;

describe("getPlateRowIndex", () => {
  test.each([
    ["2行ある", 4, 5],
    ["1行だけある", 5, 3],
    ["1行も無い", 6, 4],
  ])(
    "当たった行の下に%s盤面で、当たった行を隠さない所を選ぶこと",
    (_, answerRowIndex, expected) => {
      const plateRowIndex = getPlateRowIndex(answerRowIndex, 7);

      expect(plateRowIndex).toBe(expected);
    },
  );
});
