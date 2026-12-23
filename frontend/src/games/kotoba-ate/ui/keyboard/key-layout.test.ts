import {
  getKotobaAteKanaForms,
  kotobaAteKanaList,
} from "@/games/kotoba-ate/puzzle/kana";
import { kotobaAteKeyColumns } from "@/games/kotoba-ate/ui/keyboard/key-layout";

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
