import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  goalRuleExample,
  jumpRuleExample,
  type PegSolitaireHowToPlayExample,
  strandedExample,
} from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/TouchableExample";

function press(position: string) {
  fireEvent.click(
    screen.getByRole("button", { name: new RegExp(`^${position} `) }),
  );
}

function getHintedHole(): string | undefined {
  return screen
    .getAllByRole("button")
    .find((button) => button.querySelector("[data-how-to-play-press-hint]"))
    ?.getAttribute("aria-label")
    ?.split(" ")[0];
}

function listPegHoles(): (string | undefined)[] {
  return screen
    .getAllByRole("button", { name: /ペグ$/ })
    .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
}

afterEach(cleanup);

function renderExample(example: PegSolitaireHowToPlayExample) {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableExample example={example} judged />
    </HowToPlayExamplePanel>,
  );
}

describe("TouchableExample", () => {
  describe("跳び方の例の場合", () => {
    beforeEach(() => {
      renderExample(jumpRuleExample);
    });

    test("ペグを押すと跳べる穴を指し、その穴を押すと跳んで手がかりを消すこと", () => {
      const hints = [getHintedHole()];
      press("1行1列");
      hints.push(getHintedHole());
      press("1行3列");
      hints.push(getHintedHole());

      expect(hints).toEqual(["1行1列", "1行3列", undefined]);
      expect(listPegHoles()).toEqual(["1行3列", "1行5列"]);
    });

    test("触った後だけ元に戻すボタンを使え、押すと始めの並びに戻すこと", () => {
      const reset = screen.getByLabelText("例を元に戻す");
      const disabledBefore = reset.hasAttribute("disabled");
      press("1行1列");
      press("1行3列");
      fireEvent.click(reset);

      const pegHoles = listPegHoles();

      expect(disabledBefore).toBe(true);
      expect(pegHoles).toEqual(["1行1列", "1行2列", "1行5列"]);
    });
  });

  const endingCases = [
    [
      "最後の1つになると、完成",
      goalRuleExample,
      ["1行2列", "1行4列", "1行5列", "1行3列"],
      "完成",
    ],
    [
      "離れた2つが残ると、どのペグも跳べない",
      strandedExample,
      ["1行3列", "1行1列"],
      "どのペグも跳べない",
    ],
  ] as const;

  describe.each(endingCases)(
    "%sの例の場合",
    (_, example, positions, verdict) => {
      beforeEach(() => {
        renderExample(example);
      });

      test("判定を途中から替えること", () => {
        const before = screen.getByRole("figure").getAttribute("aria-label");
        for (const position of positions) {
          press(position);
        }

        const after = screen.queryByRole("figure", { name: verdict });

        expect(before).not.toBe(verdict);
        expect(after).not.toBeNull();
      });
    },
  );
});
