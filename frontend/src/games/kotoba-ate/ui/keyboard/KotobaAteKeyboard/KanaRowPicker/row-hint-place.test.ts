import { findRowHintPlace } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaRowPicker/row-hint-place";

const kaRowIndex = 1;
const taRowIndex = 3;
const maRowIndex = 6;

describe("findRowHintPlace", () => {
  test("答えの文字の行を選んでいなければ、その行を示すこと", () => {
    const place = findRowHintPlace("か", [], taRowIndex);

    expect(place).toEqual({ type: "row", rowIndex: kaRowIndex });
  });

  test("答えの文字の行を選んでいれば、行ではなく文字を示すこと", () => {
    const place = findRowHintPlace("く", [], kaRowIndex);

    expect(place).toEqual({ type: "kana", position: 2, span: 1 });
  });

  describe("選ばせる文字が別々の行にある場合", () => {
    const choices = ["ま", "か", "な"];

    test.each([taRowIndex, maRowIndex])(
      "%d番目の行を選んでいる間は、どの行かを明かさず、行の段の全体を示すこと",
      (selectedRowIndex) => {
        const place = findRowHintPlace("か", choices, selectedRowIndex);

        expect(place).toEqual({ type: "every-row" });
      },
    );

    test("答えの文字の行を選ぶと、その文字だけを示すこと", () => {
      const place = findRowHintPlace("か", choices, kaRowIndex);

      expect(place).toEqual({ type: "kana", position: 0, span: 1 });
    });
  });

  describe("選ばせる文字が答えと同じ行にもある場合", () => {
    const choices = ["ま", "か", "み"];

    test("その行を選ぶまでは、行を示すこと", () => {
      const place = findRowHintPlace("み", choices, kaRowIndex);

      expect(place).toEqual({ type: "row", rowIndex: maRowIndex });
    });

    test("その行を選ぶと、同じ行の選ばせる文字をまとめて示すこと", () => {
      const place = findRowHintPlace("み", choices, maRowIndex);

      expect(place).toEqual({ type: "kana", position: 0, span: 2 });
    });
  });
});
