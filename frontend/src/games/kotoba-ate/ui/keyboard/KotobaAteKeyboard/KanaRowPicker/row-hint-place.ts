import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import {
  findKotobaAteRowIndex,
  kotobaAteKeyColumns,
} from "@/games/kotoba-ate/ui/keyboard/key-layout";

export type RowHintPlace =
  | { type: "every-row" }
  | { type: "row"; rowIndex: number }
  | { type: "kana"; position: number; span: number };

/**
 * 行と文字の2段のキーで、次に押す所を1つだけ選ぶ。
 * 選ばせる文字が別々の行にあれば行を選ばせ、同じ行に並んでいればその中から選ばせる。
 */
export function findRowHintPlace(
  answer: KotobaAteKana,
  choices: readonly KotobaAteKana[],
  selectedRowIndex: number,
): RowHintPlace {
  const rowIndex = findKotobaAteRowIndex(answer);
  const positions = kotobaAteKeyColumns[rowIndex]!.flatMap((kana, position) =>
    kana !== null && (kana === answer || choices.includes(kana))
      ? position
      : [],
  );
  if (rowIndex === selectedRowIndex) {
    const position = positions[0]!;
    return {
      type: "kana",
      position,
      span: positions.at(-1)! - position + 1,
    };
  }
  return choices.length > 1 && positions.length === 1
    ? { type: "every-row" }
    : { type: "row", rowIndex };
}
