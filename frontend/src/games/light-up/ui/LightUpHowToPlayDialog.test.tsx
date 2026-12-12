import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  LIGHT_UP_REMOVED_BULB_PENALTY,
  LIGHT_UP_RESTART_PENALTY,
  LIGHT_UP_SCORE_MAXIMUMS,
  LIGHT_UP_UNDO_PENALTY,
} from "@/games/light-up/score";
import { LightUpHowToPlayDialog } from "@/games/light-up/ui/LightUpHowToPlayDialog";

afterEach(cleanup);

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "美術館の遊び方" });
}

function openTab(name: string): HTMLElement {
  fireEvent.mouseDown(within(getDialog()).getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return within(getDialog()).getByRole("tabpanel", { name });
}

describe("LightUpHowToPlayDialog", () => {
  describe("開いた場合", () => {
    beforeEach(() => {
      render(<LightUpHowToPlayDialog open onClose={vi.fn()} />);
    });

    test("ゴールの盤面を、1つだけ描くこと", () => {
      const goals = within(getDialog()).getAllByRole("img", {
        name: "ゴールの盤面",
      });

      expect(goals).toHaveLength(1);
    });

    test("ルールのタブで、照らし方・全部照らすこと・数字の意味を言うこと", () => {
      const panel = within(getDialog()).getByRole("tabpanel", {
        name: "ルール",
      });

      const rules = within(panel)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent);

      expect(rules).toEqual([
        "電球は柱に当たるまで縦と横の床を照らします。",
        "床を全部照らします。電球どうしは照らし合わせません。",
        "柱の数字は上下左右に接する電球の数です。",
      ]);
    });

    test("数字が薄くなるのは1以上の数字だけだと言うこと", () => {
      const panel = within(getDialog()).getByRole("tabpanel", {
        name: "ルール",
      });

      const text = panel.textContent ?? "";

      expect(text).toContain("1以上の数字はちょうどで薄く");
    });

    test("操作のタブを、置き方・やり直し・キーボードのまとまりに分けること", () => {
      const panel = openTab("操作");

      const titles = within(panel)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent);

      expect(titles).toEqual(["置き方", "やり直し", "キーボード"]);
    });

    test("採点のタブで、満点と減点を score.ts の値から示すこと", () => {
      const panel = openTab("採点");

      const text = panel.textContent ?? "";

      expect(text).toContain(`${LIGHT_UP_SCORE_MAXIMUMS.accuracy}点`);
      expect(text).toContain(`${LIGHT_UP_SCORE_MAXIMUMS.speed}点`);
      expect(text).toContain(`1個 −${LIGHT_UP_REMOVED_BULB_PENALTY}点`);
      expect(text).toContain(`1回 −${LIGHT_UP_RESTART_PENALTY}点`);
      expect(text).toContain(`1回 −${LIGHT_UP_UNDO_PENALTY}点`);
    });
  });
});
