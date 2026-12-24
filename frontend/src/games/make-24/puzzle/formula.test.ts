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

function countKind(
  tokens: readonly Make24FormulaToken[],
  kind: Make24FormulaToken["kind"],
): number {
  return tokens.filter((token) => token.kind === kind).length;
}

function pickNumber({ tokens }: Make24Formula): Make24FormulaToken[] {
  const cardIndex = countKind(tokens, "number");
  return cardIndex < 4
    ? [{ kind: "number", cardIndex, value: cardIndex + 1 }]
    : [];
}

/** 何も無い式から、末尾に `length` 回まで入れて書ける式と、その途中のどこかに入力位置を置いた式の全部。 */
function listFormulas(length: number): Make24Formula[] {
  let written: Make24Formula[] = [emptyMake24Formula];
  const all = [...written];
  for (let count = 0; count < length; count += 1) {
    written = written.flatMap((formula) =>
      [...pickNumber(formula), plus, open, close].flatMap((token) => {
        const insertion = insertMake24FormulaToken(formula, token);
        return insertion.status === "inserted" &&
          insertion.formula.tokens.length > formula.tokens.length
          ? [insertion.formula]
          : [];
      }),
    );
    all.push(...written);
  }
  return all.flatMap(({ tokens }) =>
    Array.from({ length: tokens.length + 1 }, (_, caret) => ({
      tokens,
      caret,
    })),
  );
}

/** 4つの数と3つの記号を書き切れる長さまでの式。 */
const formulas = listFormulas(7);

function accepts(formula: Make24Formula, token: Make24FormulaToken): boolean {
  return insertMake24FormulaToken(formula, token).status === "inserted";
}

function followsOperand({ tokens, caret }: Make24Formula): boolean {
  const left = tokens[caret - 1]?.kind;
  return left === "number" || left === "close";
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
      const inserted = insertAndFormat(tokens, caret, token);

      expect(inserted).toBe(expected);
    },
  );

  test("数か「)」の右でない所にだけ、数と「(」を入れられること", () => {
    const mismatched = formulas.filter(
      (formula) =>
        countKind(formula.tokens, "open") < MAX_MAKE_24_FORMULA_OPEN_COUNT &&
        [...pickNumber(formula), open].some(
          (token) => accepts(formula, token) === followsOperand(formula),
        ),
    );

    expect(mismatched).toEqual([]);
  });

  test("隣に記号が無ければ、数か「)」の右にだけ、3つまで記号を入れられること", () => {
    const apart = formulas.filter(
      ({ tokens, caret }) =>
        tokens[caret - 1]?.kind !== "operator" &&
        tokens[caret]?.kind !== "operator",
    );

    const mismatched = apart.filter(
      (formula) =>
        accepts(formula, plus) !==
        (followsOperand(formula) && countKind(formula.tokens, "operator") < 3),
    );

    expect(mismatched).toEqual([]);
  });

  test("閉じていない「(」が左にあるときだけ、数か「)」の右に「)」を入れられること", () => {
    const mismatched = formulas.filter((formula) => {
      const left = formula.tokens.slice(0, formula.caret);
      const unclosed = countKind(left, "open") > countKind(left, "close");
      return accepts(formula, close) !== (followsOperand(formula) && unclosed);
    });

    expect(mismatched).toEqual([]);
  });

  test("使った数は断ること", () => {
    const inserted = insertAndFormat([one, plus], 2, one);

    expect(inserted).toBe("refused");
  });

  test("決めた数より多い開きかっこは断ること", () => {
    const tokens = Array.from(
      { length: MAX_MAKE_24_FORMULA_OPEN_COUNT },
      () => open,
    );

    const inserted = insertAndFormat(tokens, tokens.length, open);

    expect(inserted).toBe("refused");
  });

  test("右に余る閉じかっこが1つになる閉じかっこは入れること", () => {
    const tokens = [open, one, plus, eleven, close];

    const inserted = insertAndFormat(tokens, 2, close);

    expect(inserted).toBe("(1)|+11)");
  });

  test("余る閉じかっこが2つになる閉じかっこは断ること", () => {
    const tokens = [open, one, close, plus, eleven, close];

    const inserted = insertAndFormat(tokens, 2, close);

    expect(inserted).toBe("refused");
  });
});

describe("deleteMake24FormulaToken", () => {
  test("入力位置の左の1つを消すこと", () => {
    const formula = { tokens: [one, plus, eleven], caret: 2 };

    const deleted = deleteMake24FormulaToken(formula);

    expect(formatFormula(deleted)).toBe("1|11");
  });

  test("入力位置が始めにあるときは、式を変えないこと", () => {
    const formula = { tokens: [one], caret: 0 };

    const deleted = deleteMake24FormulaToken(formula);

    expect(deleted).toBe(formula);
  });

  test("「)」を消すと、閉じる所を選んでいる途中の印を付けること", () => {
    const edited = deleteMake24FormulaToken({
      tokens: [open, one, close],
      caret: 3,
    });

    expect(edited.awaitsClose).toBe(true);
  });
});

describe("editMake24Formula", () => {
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
  ])[])(
    "%s と、閉じる所を選んでいる途中の印を直すこと",
    (_, edit, caret, expected) => {
      const edited = editMake24Formula(
        { ...unclosed, caret, awaitsClose: true },
        edit,
      );

      expect(edited.awaitsClose ?? false).toBe(expected);
    },
  );
});

describe("moveMake24FormulaCaret", () => {
  test.each([
    [1, "1|+"],
    [-1, "|1+"],
    [3, "1+|"],
  ])("%d へ動かすと、式の中に収まる位置へ動くこと", (caret, expected) => {
    const formula = { tokens: [one, plus], caret: 2 };

    const moved = moveMake24FormulaCaret(formula, caret);

    expect(formatFormula(moved)).toBe(expected);
  });

  test("空の式では動かないこと", () => {
    const moved = moveMake24FormulaCaret(emptyMake24Formula, 1);

    expect(moved).toBe(emptyMake24Formula);
  });
});
