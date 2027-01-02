import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  getHolePoints,
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
} from "@/games/rope-untangle/puzzle/board-geometry";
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

function dragFromHoleToNowhere(hole: number): void {
  const board = screen.getByRole("group", { name: "ロープほどき盤面" });
  const { x, y } = getHolePoints(solvedRuleExample.figure.board.holeCount)[
    hole
  ]!;
  const pointer = { pointerId: 1, pointerType: "touch", isPrimary: true };
  const nowhere = {
    clientX: ROPE_UNTANGLE_BOARD_WIDTH / 2,
    clientY: ROPE_UNTANGLE_BOARD_HEIGHT / 2,
  };
  fireEvent.pointerDown(board, { ...pointer, clientX: x, clientY: y });
  fireEvent.pointerMove(board, { ...pointer, ...nowhere });
  fireEvent.pointerUp(board, { ...pointer, ...nowhere });
}

function renderExample(example: RopeUntangleHowToPlayExample) {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableExample example={example} judged />
    </HowToPlayExamplePanel>,
  );
}

beforeEach(() => {
  // 盤の大きさを返さない jsdom で、盤の座標を画面の位置にそのまま使う。
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, ROPE_UNTANGLE_BOARD_WIDTH, ROPE_UNTANGLE_BOARD_HEIGHT),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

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

    describe("手がかりの端を選んでいる場合", () => {
      beforeEach(() => {
        fireEvent.click(getHole(2));
      });

      test("手がかりで、行き先の穴を指すこと", () => {
        const hints = listHintedHoles();

        expect(hints).toEqual(["穴5"]);
      });

      test("選びを外すと、手がかりをその端へ戻すこと", () => {
        fireEvent.pointerDown(document.body);

        const hints = listHintedHoles();

        expect(hints).toEqual(["穴3"]);
      });

      test("その端を運んで穴の無い所で離しても、手がかりをその端へ戻すこと", () => {
        dragFromHoleToNowhere(2);

        const hints = listHintedHoles();

        expect(hints).toEqual(["穴3"]);
      });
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
