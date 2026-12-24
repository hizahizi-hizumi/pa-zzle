import {
  getKotobaAteKanaForms,
  type KotobaAteKana,
} from "@/games/kotoba-ate/puzzle/kana";

export const kotobaAteKeyColumns: readonly (readonly (KotobaAteKana | null)[])[] =
  [
    ["あ", "い", "う", "え", "お"],
    ["か", "き", "く", "け", "こ"],
    ["さ", "し", "す", "せ", "そ"],
    ["た", "ち", "つ", "て", "と"],
    ["な", "に", "ぬ", "ね", "の"],
    ["は", "ひ", "ふ", "へ", "ほ"],
    ["ま", "み", "む", "め", "も"],
    ["や", null, "ゆ", null, "よ"],
    ["ら", "り", "る", "れ", "ろ"],
    ["わ", "を", "ん", "ー", null],
  ];

/** 行を選んでから文字を押すキーで、選んでいる行。 */
export type KotobaAteRowSelection = {
  selectedRowIndex: number;
  onSelectRow: (rowIndex: number) => void;
};

/** その文字のキーがある行の番号。「ば」のように形を変えた文字は、元の文字の行にある。 */
export function findKotobaAteRowIndex(kana: KotobaAteKana): number {
  return kotobaAteKeyColumns.findIndex((column) =>
    column.some(
      (key) => key !== null && getKotobaAteKanaForms(key).includes(kana),
    ),
  );
}
