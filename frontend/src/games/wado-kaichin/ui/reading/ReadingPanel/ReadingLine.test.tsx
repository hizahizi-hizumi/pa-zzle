import { cleanup, render, screen } from "@testing-library/react";
import { ReadingLine } from "@/games/wado-kaichin/ui/reading/ReadingPanel/ReadingLine";

afterEach(cleanup);

describe("ReadingLine", () => {
  test.each([
    ["何も打っていない", "", "", false, ""],
    ["漢字のある読みを打った", "ひと", "", true, "ひと"],
    ["漢字の無い読みを打った", "いぬぬ", "", false, "いぬぬ漢字なし"],
    ["読みの始めの英字を打った", "", "h", false, "h"],
    ["読みの途中の英字を打った", "ひ", "t", false, "ひt"],
  ])(
    "%sときに、読みと、漢字が無いことの知らせを出し分けること",
    (_, kana, pendingRomaji, found, expected) => {
      render(
        <ReadingLine
          draft={{ kana, pendingRomaji, used: false }}
          found={found}
        />,
      );
      const shown = screen.getByRole("status", { name: "読み" }).textContent;

      expect(shown).toBe(expected);
    },
  );
});
