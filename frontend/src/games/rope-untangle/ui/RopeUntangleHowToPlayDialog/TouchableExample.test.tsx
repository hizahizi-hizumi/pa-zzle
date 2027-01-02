import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  coverRuleExample,
  type RopeUntangleHowToPlayExample,
  solvedRuleExample,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/TouchableExample";

function getHole(hole: number): HTMLElement {
  return screen.getByRole("button", { name: new RegExp(`^穴${hole + 1} `) });
}

function listHintedHoles(): (string | undefined)[] {
  return screen
    .getAllByRole("button", { name: /^穴/ })
    .filter((button) => button.querySelector("[data-how-to-play-press-hint]"))
    .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
}

function renderExample(example: RopeUntangleHowToPlayExample) {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableExample example={example} judged />
    </HowToPlayExamplePanel>,
  );
}

afterEach(cleanup);

describe("TouchableExample", () => {
  describe("1手でほどける例の場合", () => {
    beforeEach(() => {
      renderExample(solvedRuleExample);
    });

    test("手がかりの穴を順に押すと、判定が途中から完成に替わること", () => {
      const verdicts = [screen.getByRole("figure").textContent];
      fireEvent.click(getHole(2));
      fireEvent.click(getHole(4));

      const figure = screen.getByRole("figure", { name: "完成" });

      expect(verdicts[0]).toContain("途中");
      expect(figure).toBeTruthy();
    });

    test("触った後に元に戻すボタンを押すと、始めの盤と手がかりに戻すこと", () => {
      fireEvent.click(getHole(2));
      fireEvent.click(getHole(4));
      fireEvent.click(screen.getByLabelText("例を元に戻す"));

      const hole = getHole(2).getAttribute("aria-label");

      expect(hole).toBe("穴3 ロープ2の端 動かせる");
      expect(listHintedHoles()).toEqual(["穴3"]);
    });
  });

  describe("上に乗っているロープをどける例の場合", () => {
    beforeEach(() => {
      renderExample(coverRuleExample);
    });

    test("動かせない端を押すと、乗っているロープを赤くし、次にそのロープの端を指すこと", () => {
      fireEvent.click(getHole(0));

      const blockingRopes = document.querySelectorAll(
        '[data-rope-tone="blocking"]',
      );

      expect(blockingRopes).toHaveLength(1);
      expect(listHintedHoles()).toEqual(["穴3"]);
    });

    test("手がかりに無い端を押すと、手がかりを消すこと", () => {
      fireEvent.click(getHole(5));

      const hints = listHintedHoles();

      expect(hints).toEqual([]);
    });
  });
});
