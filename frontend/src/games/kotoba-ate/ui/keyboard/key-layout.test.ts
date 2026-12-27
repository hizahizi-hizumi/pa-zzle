import {
  getKotobaAteKanaForms,
  kotobaAteKanaList,
} from "@/games/kotoba-ate/puzzle/kana";
import {
  findKotobaAteRowIndex,
  kotobaAteKeyColumns,
} from "@/games/kotoba-ate/ui/keyboard/key-layout";

describe("kotobaAteKeyColumns", () => {
  test("入れられる文字のすべてを、どれか1つのキーから入れられること", () => {
    const reachable = kotobaAteKeyColumns
      .flat()
      .filter((kana) => kana !== null)
      .flatMap(getKotobaAteKanaForms)
      .toSorted();

    expect(reachable).toEqual(kotobaAteKanaList);
  });
});

describe("findKotobaAteRowIndex", () => {
  test.each([
    ["あ", 0],
    ["ば", 5],
    ["っ", 3],
    ["ー", 9],
  ])("「%s」を入れられるキーの行を返すこと", (kana, expected) => {
    const rowIndex = findKotobaAteRowIndex(kana);

    expect(rowIndex).toBe(expected);
  });
});
