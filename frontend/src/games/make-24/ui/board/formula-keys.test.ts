import { findFormulaInputByKey } from "@/games/make-24/ui/board/formula-keys";

const plainPress = {
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  repeat: false,
};

describe("findFormulaInputByKey", () => {
  test.each([
    ["数字", "3", { type: "type-digit", digit: "3" }],
    [
      "記号",
      "*",
      { type: "insert", token: { kind: "operator", operator: "multiply" } },
    ],
    ["開きかっこ", "(", { type: "insert", token: { kind: "open" } }],
    ["閉じかっこ", ")", { type: "insert", token: { kind: "close" } }],
    ["左の矢印", "ArrowLeft", { type: "move-caret", caret: 1 }],
    ["右の矢印", "ArrowRight", { type: "move-caret", caret: 3 }],
    ["Backspace", "Backspace", { type: "delete" }],
    ["式を書かないキー", "a", null],
  ])("%s のキーを、式への入力として読むこと", (_, key, expected) => {
    const input = findFormulaInputByKey({ ...plainPress, key }, 2);

    expect(input).toEqual(expected);
  });

  test.each(["altKey", "ctrlKey", "metaKey"] as const)(
    "%s と一緒に打ったキーは、ブラウザの操作に残すこと",
    (modifier) => {
      const input = findFormulaInputByKey(
        { ...plainPress, key: "1", [modifier]: true },
        2,
      );

      expect(input).toBeNull();
    },
  );

  test.each([
    ["数字は、1回だけ読む", "1", null],
    ["Backspace は、続けて読む", "Backspace", { type: "delete" }],
  ])("押し続けた%sこと", (_, key, expected) => {
    const input = findFormulaInputByKey(
      { ...plainPress, key, repeat: true },
      2,
    );

    expect(input).toEqual(expected);
  });
});
