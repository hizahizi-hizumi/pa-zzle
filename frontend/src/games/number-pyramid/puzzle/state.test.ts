import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import type { NumberPyramidDigit } from "@/games/number-pyramid/puzzle/number-entry";
import {
  createNumberPyramidInitialState,
  enterNumberPyramidDigit,
  eraseNumberPyramidCell,
  finishNumberPyramidMemoDraft,
  isPickingNumberPyramidMemoToErase,
  isSameNumberPyramidState,
  listShownNumberPyramidMemoNumbers,
  type NumberPyramidState,
  writeNumberPyramidMemoDigit,
} from "@/games/number-pyramid/puzzle/state";

const baseCell = 0;
const upperCell = 4;
const empty = createNumberPyramidInitialState(
  parseNumberPyramidBoard([".", ". .", ". . .", ". . . ."]),
);

/** 受けない数字を渡したら、テストの準備の誤りとして落とす。 */
function applyDigits(
  state: NumberPyramidState,
  digits: readonly NumberPyramidDigit[],
  apply: (
    current: NumberPyramidState,
    digit: NumberPyramidDigit,
  ) => NumberPyramidState | null,
): NumberPyramidState {
  return digits.reduce((current, digit) => {
    const next = apply(current, digit);
    if (next === null) {
      throw new Error(`Digit ${digit} must be accepted`);
    }
    return next;
  }, state);
}

function enterNumber(
  state: NumberPyramidState,
  cellIndex: number,
  digits: readonly NumberPyramidDigit[],
): NumberPyramidState {
  return applyDigits(state, digits, (current, digit) =>
    enterNumberPyramidDigit(current, cellIndex, digit, true),
  );
}

function writeMemo(
  state: NumberPyramidState,
  cellIndex: number,
  digits: readonly NumberPyramidDigit[],
): NumberPyramidState {
  return applyDigits(state, digits, (current, digit) =>
    writeNumberPyramidMemoDigit(current, cellIndex, digit, true),
  );
}

const fullMemo = writeMemo(empty, upperCell, [1, 6, 9, 1, 2, 1, 4]);
const fullMemoWithDraft = writeMemo(fullMemo, upperCell, [1]);

/** 9 と、桁の足りないまま残した 1。 */
const leftUnfinished = finishNumberPyramidMemoDraft(
  writeMemo(empty, upperCell, [9, 1]),
  upperCell,
);
/** 9・12・14 と、桁の足りないまま残した 1。 */
const leftUnfinishedInFull = finishNumberPyramidMemoDraft(
  writeMemo(empty, upperCell, [9, 1, 2, 1, 4, 1]),
  upperCell,
);

describe("enterNumberPyramidDigit", () => {
  const partial = enterNumber(empty, upperCell, [1]);

  test.each([
    ["続けて書いている数には桁を足す", true, 12],
    ["続けて書いていなければ、桁の足りない数からも新しい数を始める", false, 2],
  ])("%sこと", (_, continuesWriting, expected) => {
    const next = enterNumberPyramidDigit(
      partial,
      upperCell,
      2,
      continuesWriting,
    );

    expect(next?.cells[upperCell]).toBe(expected);
  });

  test("同じ数をもう一度入れても盤面を変えないこと", () => {
    const repeated = enterNumberPyramidDigit(partial, upperCell, 1, false);

    expect(repeated).toBe(partial);
  });

  test("0 から始まる数を受けないこと", () => {
    const next = enterNumberPyramidDigit(partial, upperCell, 0, false);

    expect(next).toBeNull();
  });
});

describe("writeNumberPyramidMemoDigit", () => {
  const draftOnly = writeMemo(empty, upperCell, [1]);
  const writtenCases = [
    [
      "下の段には 1〜9 を9個とも書ける",
      empty,
      baseCell,
      [9, 8, 7, 6, 5, 4, 3, 2, 1],
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
    ],
    [
      "上の段には、桁がそろうごとに小さい順に書く",
      empty,
      upperCell,
      [1, 6, 9, 1, 2, 1, 4],
      [9, 12, 14, 16],
    ],
    ["もう書いてある数を書くと消す", fullMemo, upperCell, [1, 2], [9, 14, 16]],
    [
      "桁の足りないまま残した数と同じ数字を書くと、その続きにする",
      leftUnfinished,
      upperCell,
      [1, 2],
      [9, 12],
    ],
    [
      "4個でいっぱいでも、桁の足りないまま残した数の続きを書ける",
      leftUnfinishedInFull,
      upperCell,
      [1, 6],
      [9, 12, 14, 16],
    ],
    [
      "残した数の続きを書いて、もう書いてある数になったら、残した数を置いたままその数を消す",
      leftUnfinishedInFull,
      upperCell,
      [1, 2],
      [1, 9, 14],
    ],
  ] as const;

  test.each(writtenCases)("%sこと", (_, state, cellIndex, digits, expected) => {
    const written = writeMemo(state, cellIndex, digits);

    expect(written.memos[cellIndex]).toEqual({
      numbers: expected,
      draft: null,
    });
  });

  test.each([
    ["1桁の数", fullMemo, 8],
    ["書きかけの続き", fullMemoWithDraft, 3],
  ] as const)(
    "上の段が4個でいっぱいなら、新しい数になる%sを受けないこと",
    (_, state, digit) => {
      const next = writeNumberPyramidMemoDigit(state, upperCell, digit, true);

      expect(next).toBeNull();
    },
  );

  test("続けて書いていなければ、書きかけを1つの数として残し、新しい数を始めること", () => {
    const next = writeNumberPyramidMemoDigit(draftOnly, upperCell, 9, false);

    expect(next?.memos[upperCell]).toEqual({ numbers: [1, 9], draft: null });
  });
});

describe("isPickingNumberPyramidMemoToErase", () => {
  const cases = [
    ["4個のメモに押した途中の桁", fullMemoWithDraft, true],
    ["4個のメモ", fullMemo, false],
    ["4個目の書きかけ", writeMemo(empty, upperCell, [6, 8, 9, 1]), false],
    [
      "4個のうち、残した数の続き",
      writeMemo(leftUnfinishedInFull, upperCell, [1]),
      false,
    ],
  ] as const;

  test.each(cases)(
    "%sに、消すメモを選んでいるかを答えること",
    (_, state, expected) => {
      const picking = isPickingNumberPyramidMemoToErase(
        state.memos[upperCell]!,
      );

      expect(picking).toBe(expected);
    },
  );
});

describe("listShownNumberPyramidMemoNumbers", () => {
  const cases = [
    ["書きかけを後ろに置く", writeMemo(empty, upperCell, [9, 1]), [9, 1]],
    [
      "残した数の続きを書いている間は、その数を後ろに1つだけ置く",
      writeMemo(leftUnfinished, upperCell, [1]),
      [9, 1],
    ],
    ["消すメモを選ぶ途中の桁は並べない", fullMemoWithDraft, [9, 12, 14, 16]],
  ] as const;

  test.each(cases)("%sこと", (_, state, expected) => {
    const shown = listShownNumberPyramidMemoNumbers(state.memos[upperCell]!);

    expect(shown).toEqual(expected);
  });
});

describe("finishNumberPyramidMemoDraft", () => {
  const draftOnly = writeMemo(empty, upperCell, [1]);
  const cases = [
    ["桁が足りなくても、1つの数として残す", draftOnly, [1]],
    [
      "残した数の続きを書かなければ、そのまま残す",
      writeMemo(leftUnfinished, upperCell, [1]),
      [1, 9],
    ],
    ["4個でいっぱいなら捨てる", fullMemoWithDraft, [9, 12, 14, 16]],
  ] as const;

  test.each(cases)("書きかけを終えると、%sこと", (_, state, expected) => {
    const finished = finishNumberPyramidMemoDraft(state, upperCell);

    expect(finished.memos[upperCell]).toEqual({
      numbers: expected,
      draft: null,
    });
  });
});

describe("eraseNumberPyramidCell", () => {
  const eraseCases = [
    [
      "入れた数を1桁だけ消す",
      enterNumber(fullMemo, upperCell, [1, 2]),
      enterNumber(fullMemo, upperCell, [1]),
    ],
    [
      "最後の桁を消してもメモを残す",
      enterNumber(fullMemo, upperCell, [1]),
      fullMemo,
    ],
    ["書きかけも含めて、メモをまとめて消す", fullMemoWithDraft, empty],
    ["書き終えたメモをまとめて消す", fullMemo, empty],
  ] as const;

  test.each(eraseCases)("%sこと", (_, state, expected) => {
    const erased = eraseNumberPyramidCell(state, upperCell);

    expect(erased).toEqual(expected);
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
    ["数が違う盤面", enterNumber(fullMemo, baseCell, [1]), false],
    ["メモが違う盤面", writeMemo(fullMemo, upperCell, [1, 2]), false],
    ["書きかけのメモが違う盤面", fullMemoWithDraft, false],
  ] as const;

  test.each(cases)("%sに、同じかを正しく答えること", (_, other, expected) => {
    const same = isSameNumberPyramidState(fullMemo, other);

    expect(same).toBe(expected);
  });
});
