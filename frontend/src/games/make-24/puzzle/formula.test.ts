import {
  deleteMake24FormulaToken,
  editMake24Formula,
  emptyMake24Formula,
  insertMake24FormulaToken,
  MAX_MAKE_24_FORMULA_OPEN_COUNT,
  type Make24Formula,
  type Make24FormulaEdit,
  type Make24FormulaToken,
  moveMake24FormulaCaret,
} from "@/games/make-24/puzzle/formula";
import { make24OperatorSymbols } from "@/games/make-24/puzzle/operator";

const one: Make24FormulaToken = { kind: "number", cardIndex: 0, value: 1 };
const eleven: Make24FormulaToken = { kind: "number", cardIndex: 1, value: 11 };
const anotherEleven: Make24FormulaToken = {
  kind: "number",
  cardIndex: 2,
  value: 11,
};
const plus: Make24FormulaToken = { kind: "operator", operator: "add" };
const times: Make24FormulaToken = { kind: "operator", operator: "multiply" };
const open: Make24FormulaToken = { kind: "open" };
const close: Make24FormulaToken = { kind: "close" };

function formatToken(token: Make24FormulaToken): string {
  switch (token.kind) {
    case "number":
      return String(token.value);
    case "operator":
      return make24OperatorSymbols[token.operator];
    case "open":
      return "(";
    case "close":
      return ")";
  }
}

/** 入力位置を `|` で示して書く。 */
function formatFormula({ tokens, caret }: Make24Formula): string {
  return tokens.map(formatToken).toSpliced(caret, 0, "|").join("");
}

function insertAndFormat(
  tokens: readonly Make24FormulaToken[],
  caret: number,
  token: Make24FormulaToken,
): string {
  const insertion = insertMake24FormulaToken({ tokens, caret }, token);
  return insertion.status === "inserted"
    ? formatFormula(insertion.formula)
    : insertion.status;
}

describe("insertMake24FormulaToken", () => {
  test.each([
    ["空の式に数", [], 0, one, "1|"],
    ["空の式に開きかっこ", [], 0, open, "(|"],
    ["数の後に記号", [one], 1, plus, "1+|"],
    ["閉じかっこの後に記号", [open, one, close], 3, times, "(1)×|"],
    ["記号の後に開きかっこ", [one, plus], 2, open, "1+(|"],
    ["開いたかっこの中の数の後に閉じかっこ", [open, one], 2, close, "(1)|"],
    ["同じ値の別のボタンの数", [eleven, plus], 2, anotherEleven, "11+11|"],
    ["記号のすぐ後の別の記号", [one, plus], 2, times, "1×|"],
    [
      "右に式が続く記号のすぐ後の別の記号",
      [one, plus, eleven],
      2,
      times,
      "1×|11",
    ],
    ["数の前の開きかっこ", [one, plus, eleven], 0, open, "(|1+11"],
    ["記号のすぐ前の別の記号", [one, plus, eleven], 1, times, "1×|11"],
    ["記号と記号の間の別の記号", [one, plus, plus, eleven], 2, times, "1×|11"],
    ["数の前の数", [one, plus], 0, eleven, "11|1+"],
  ] as const)(
    "%s は、入力位置に入れて入力位置を進めること",
    (_, tokens, caret, token, expected) => {
      expect(insertAndFormat(tokens, caret, token)).toBe(expected);
    },
  );

  test.each([
    ["数の後の数", [one], 1, eleven],
    ["閉じかっこの後の数", [open, one, close], 3, eleven],
    ["使った数", [one, plus], 2, one],
    ["始めの記号", [], 0, plus],
    ["開きかっこの後の記号", [open], 1, plus],
    ["数の後の開きかっこ", [one], 1, open],
    ["開いていない閉じかっこ", [one], 1, close],
    ["入力位置より右で開くかっこの閉じかっこ", [one, plus, open], 1, close],
    ["開きかっこのすぐ後の閉じかっこ", [open], 1, close],
    ["記号の後の閉じかっこ", [open, one, plus], 3, close],
  ] as const)("%s は断ること", (_, tokens, caret, token) => {
    expect(insertAndFormat(tokens, caret, token)).toBe("refused");
  });

  test("決めた数より多い開きかっこは断ること", () => {
    const tokens = Array.from(
      { length: MAX_MAKE_24_FORMULA_OPEN_COUNT },
      () => open,
    );

    expect(insertAndFormat(tokens, tokens.length, open)).toBe("refused");
  });

  test("4つの数をつなぐのに足りる数の記号があれば、記号を断ること", () => {
    const tokens = [one, plus, one, plus, one, plus, one];

    expect(insertAndFormat(tokens, tokens.length, plus)).toBe("refused");
  });

  test("右に余る閉じかっこが1つになる閉じかっこは入れること", () => {
    const tokens = [open, one, plus, eleven, close];

    expect(insertAndFormat(tokens, 2, close)).toBe("(1)|+11)");
  });

  test("余る閉じかっこが2つになる閉じかっこは断ること", () => {
    const tokens = [open, one, close, plus, eleven, close];

    expect(insertAndFormat(tokens, 2, close)).toBe("refused");
  });
});

describe("deleteMake24FormulaToken", () => {
  test("入力位置の左の1つを消すこと", () => {
    const formula = { tokens: [one, plus, eleven], caret: 2 };

    expect(formatFormula(deleteMake24FormulaToken(formula))).toBe("1|11");
  });

  test("入力位置が始めにあるときは、式を変えないこと", () => {
    const formula = { tokens: [one], caret: 0 };

    expect(deleteMake24FormulaToken(formula)).toBe(formula);
  });
});

describe("閉じる所を選んでいる途中の印", () => {
  const unclosed = { tokens: [open, one, plus, eleven], caret: 4 };

  test.each([
    ["「(」を入れる", { type: "insert", token: open }, 0, true],
    ["「)」を入れる", { type: "insert", token: close }, 2, false],
    ["記号を替える", { type: "insert", token: times }, 3, false],
    ["数を消す", { type: "delete" }, 4, false],
    ["入力位置を動かす", { type: "move-caret", caret: 1 }, 4, true],
  ] as const satisfies readonly (readonly [
    string,
    Make24FormulaEdit,
    number,
    boolean,
  ])[])("%s と、付いている印を直すこと", (_, edit, caret, expected) => {
    const edited = editMake24Formula(
      { ...unclosed, caret, awaitsClose: true },
      edit,
    );

    expect(edited.awaitsClose ?? false).toBe(expected);
  });

  test("「)」を消すと付けること", () => {
    const edited = deleteMake24FormulaToken({
      tokens: [open, one, close],
      caret: 3,
    });

    expect(edited.awaitsClose).toBe(true);
  });
});

describe("moveMake24FormulaCaret", () => {
  test.each([
    [1, "1|+"],
    [-1, "|1+"],
    [3, "1+|"],
  ])("%d へ動かすと、式の中に収まる位置へ動くこと", (caret, expected) => {
    const formula = { tokens: [one, plus], caret: 2 };

    expect(formatFormula(moveMake24FormulaCaret(formula, caret))).toBe(
      expected,
    );
  });

  test("空の式では動かないこと", () => {
    expect(moveMake24FormulaCaret(emptyMake24Formula, 1)).toBe(
      emptyMake24Formula,
    );
  });
});
