import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import type { NumberPyramidDigit } from "@/games/number-pyramid/puzzle/number-entry";
import {
  createNumberPyramidInitialState,
  enterNumberPyramidDigit,
  eraseNumberPyramidCell,
  isSameNumberPyramidState,
  type NumberPyramidState,
  writeNumberPyramidMemoDigit,
} from "@/games/number-pyramid/puzzle/state";

const baseCell = 0;
const upperCell = 4;
const empty = createNumberPyramidInitialState(
  parseNumberPyramidBoard([".", ". .", ". . .", ". . . ."]),
);

function writeMemo(
  state: NumberPyramidState,
  cellIndex: number,
  digits: readonly NumberPyramidDigit[],
): NumberPyramidState {
  return digits.reduce(
    (current, digit) => writeNumberPyramidMemoDigit(current, cellIndex, digit),
    state,
  );
}

const fullMemo = writeMemo(empty, upperCell, [1, 6, 9, 1, 2, 1, 4]);

describe("enterNumberPyramidDigit", () => {
  test("書きかけの数に桁を足すこと", () => {
    const first = enterNumberPyramidDigit(empty, upperCell, 1);
    const second = enterNumberPyramidDigit(first, upperCell, 2);

    expect([first, second].map(({ cells }) => cells[upperCell])).toEqual([
      1, 12,
    ]);
  });

  test("同じ数をもう一度入れても盤面を変えないこと", () => {
    const entered = enterNumberPyramidDigit(empty, baseCell, 5);
    const repeated = enterNumberPyramidDigit(entered, baseCell, 5);

    expect(repeated).toBe(entered);
  });
});

describe("writeNumberPyramidMemoDigit", () => {
  test("下の段には 1〜9 を9個とも書けること", () => {
    const written = writeMemo(empty, baseCell, [9, 8, 7, 6, 5, 4, 3, 2, 1]);

    expect(written.memos[baseCell]).toEqual({
      numbers: [1, 2, 3, 4, 5, 6, 7, 8, 9],
      draft: null,
    });
  });

  test("上の段には、桁がそろうごとに小さい順に書くこと", () => {
    expect(fullMemo.memos[upperCell]).toEqual({
      numbers: [9, 12, 14, 16],
      draft: null,
    });
  });

  test("もう書いてある数を書くと消すこと", () => {
    const written = writeMemo(fullMemo, upperCell, [1, 2]);

    expect(written.memos[upperCell]).toEqual({
      numbers: [9, 14, 16],
      draft: null,
    });
  });

  test("上の段が4個でいっぱいなら、新しい数を受けないこと", () => {
    const oneDigit = writeNumberPyramidMemoDigit(fullMemo, upperCell, 8);
    const draft = writeMemo(fullMemo, upperCell, [1]);
    const twoDigits = writeNumberPyramidMemoDigit(draft, upperCell, 3);

    expect(oneDigit).toBe(fullMemo);
    expect(twoDigits).toBe(draft);
  });
});

describe("eraseNumberPyramidCell", () => {
  const entered = enterNumberPyramidDigit(
    enterNumberPyramidDigit(fullMemo, upperCell, 1),
    upperCell,
    2,
  );

  test("入れた数を1桁ずつ消し、メモを残すこと", () => {
    const once = eraseNumberPyramidCell(entered, upperCell);
    const twice = eraseNumberPyramidCell(once, upperCell);

    expect(once.cells[upperCell]).toBe(1);
    expect(twice).toEqual(fullMemo);
  });

  test("書きかけのメモは1桁だけ消し、書き終えたメモはまとめて消すこと", () => {
    const draft = writeMemo(fullMemo, upperCell, [1]);
    const withoutDraft = eraseNumberPyramidCell(draft, upperCell);
    const withoutMemo = eraseNumberPyramidCell(withoutDraft, upperCell);

    expect(withoutDraft).toEqual(fullMemo);
    expect(withoutMemo).toEqual(empty);
  });

  test("何も無いマスでは盤面を変えないこと", () => {
    const erased = eraseNumberPyramidCell(empty, upperCell);

    expect(erased).toBe(empty);
  });
});

describe("isSameNumberPyramidState", () => {
  const cases = [
    [
      "同じ中身の別の盤面",
      writeMemo(empty, upperCell, [1, 6, 9, 1, 2, 1, 4]),
      true,
    ],
    ["数が違う盤面", enterNumberPyramidDigit(fullMemo, baseCell, 1), false],
    ["メモが違う盤面", writeMemo(fullMemo, upperCell, [1, 2]), false],
    ["書きかけのメモが違う盤面", writeMemo(fullMemo, upperCell, [1]), false],
  ] as const;

  test.each(cases)("%sに、同じかを正しく答えること", (_, other, expected) => {
    const same = isSameNumberPyramidState(fullMemo, other);

    expect(same).toBe(expected);
  });
});
