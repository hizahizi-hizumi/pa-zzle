import type { NumberPyramidCellPosition } from "@/games/number-pyramid/puzzle/board";
import {
  isEmptyNumberPyramidMemo,
  type NumberPyramidMemo,
} from "@/games/number-pyramid/puzzle/state";

type NumberPyramidCellAccessibleNameInput = {
  position: NumberPyramidCellPosition;
  value: number | null;
  clue: boolean;
  memo: NumberPyramidMemo;
  violating: boolean;
};

export function getNumberPyramidCellAccessibleName({
  position: { row, column },
  value,
  clue,
  memo,
  violating,
}: NumberPyramidCellAccessibleNameInput): string {
  const written = [
    ...memo.numbers,
    ...(memo.draft === null ? [] : [`書きかけの${memo.draft}`]),
  ];
  const contents =
    value === null
      ? [
          "空き",
          isEmptyNumberPyramidMemo(memo) ? null : `メモ ${written.join("・")}`,
        ]
      : [
          String(value),
          clue ? "最初からある数" : null,
          violating ? "合っていない" : null,
        ];
  return [`下から${row + 1}段目の左から${column + 1}番目`, ...contents]
    .filter((part) => part !== null)
    .join("、");
}
