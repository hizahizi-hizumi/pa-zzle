import type { NumberPyramidCellPosition } from "@/games/number-pyramid/puzzle/board";
import { isPartialNumberPyramidNumber } from "@/games/number-pyramid/puzzle/number-entry";
import {
  isEmptyNumberPyramidMemo,
  isPickingNumberPyramidMemoToErase,
  type NumberPyramidMemo,
} from "@/games/number-pyramid/puzzle/state";
import type { NumberPyramidNumberSource } from "@/games/number-pyramid/ui/board/number-source";

const sourceNames = {
  clue: "最初からある数",
  entered: null,
  sum: "足し算で埋まった数",
} as const satisfies Record<NumberPyramidNumberSource, string | null>;

type NumberPyramidCellAccessibleNameInput = {
  position: NumberPyramidCellPosition;
  value: number | null;
  source: NumberPyramidNumberSource;
  memo: NumberPyramidMemo;
  violating: boolean;
};

export function getNumberPyramidCellAccessibleName({
  position: { row, column },
  value,
  source,
  memo,
  violating,
}: NumberPyramidCellAccessibleNameInput): string {
  const written = [
    ...memo.numbers.map((value) =>
      isPartialNumberPyramidNumber(row, value)
        ? `書きかけの${value}`
        : String(value),
    ),
    ...(memo.draft === null
      ? []
      : [
          isPickingNumberPyramidMemoToErase(memo)
            ? `消すメモの始めの${memo.draft}`
            : `書きかけの${memo.draft}`,
        ]),
  ];
  const contents =
    value === null
      ? [
          "空き",
          isEmptyNumberPyramidMemo(memo) ? null : `メモ ${written.join("・")}`,
        ]
      : [String(value), sourceNames[source], violating ? "合っていない" : null];
  return [`下から${row + 1}段目の左から${column + 1}番目`, ...contents]
    .filter((part) => part !== null)
    .join("、");
}
