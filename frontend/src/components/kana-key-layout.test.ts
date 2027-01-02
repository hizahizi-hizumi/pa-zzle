import { findKanaRowIndex, kanaKeyColumns } from "@/components/kana-key-layout";
import { getKanaForms, kanaList } from "@/games/kana";

describe("kanaKeyColumns", () => {
  test("入れられる文字のすべてを、どれか1つのキーから入れられること", () => {
    const reachable = kanaKeyColumns
      .flat()
      .filter((kana) => kana !== null)
      .flatMap(getKanaForms)
      .toSorted();

    expect(reachable).toEqual(kanaList);
  });
});

describe("findKanaRowIndex", () => {
  test.each([
    ["あ", 0],
    ["ば", 5],
    ["っ", 3],
    ["ー", 9],
  ])("「%s」を入れられるキーの行を返すこと", (kana, expected) => {
    const rowIndex = findKanaRowIndex(kana);

    expect(rowIndex).toBe(expected);
  });
});
