import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  LIGHT_UP_REMOVED_BULB_PENALTY,
  LIGHT_UP_SCORE_MAXIMUMS,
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

    test("ルールのタブで、映し方・映り合わない置き方・数字の意味・全部映すことの順に言うこと", () => {
      const panel = within(getDialog()).getByRole("tabpanel", {
        name: "ルール",
      });

      const rules = within(panel)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent);

      expect(rules).toEqual([
        "カメラは上下左右の床を壁か盤面の端まで映します。",
        "カメラどうしが映り合わないように置きます。",
        "数字の壁には上下左右の隣に置くカメラの数が書かれています。",
        "床を全部映します。",
      ]);
    });

    test("数字が薄くなるのは0以外の数字だけだと言うこと", () => {
      const panel = within(getDialog()).getByRole("tabpanel", {
        name: "ルール",
      });

      const text = panel.textContent ?? "";

      expect(text).toContain(
        "0以外の数字は隣のカメラの数が数字どおりになると薄くなります。",
      );
    });

    test("ルールの例は、できる形とできない形（全部映すは途中の形）の判定を添えること", () => {
      const panel = within(getDialog()).getByRole("tabpanel", {
        name: "ルール",
      });

      const verdicts = [
        "映り合わない",
        "映り合う",
        "数字どおり",
        "数字より多い",
        "全部映した",
        "途中",
      ].map((name) => within(panel).queryAllByRole("figure", { name }).length);

      expect(verdicts).toEqual([1, 1, 1, 1, 1, 1]);
    });

    test("操作のタブを、置き方・やり直し・キーボードのまとまりに分けること", () => {
      const panel = openTab("操作");

      const titles = within(panel)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent);

      expect(titles).toEqual(["置き方", "やり直し", "キーボード"]);
    });

    test("採点のタブで、満点と減点を score.ts の値から示し、待ったと盤面を戻すで消したカメラも数えると言うこと", () => {
      const panel = openTab("採点");

      const text = panel.textContent ?? "";

      expect(text).toContain(`${LIGHT_UP_SCORE_MAXIMUMS.accuracy}点`);
      expect(text).toContain(`${LIGHT_UP_SCORE_MAXIMUMS.speed}点`);
      expect(text).toContain(`1台 −${LIGHT_UP_REMOVED_BULB_PENALTY}点`);
      expect(text).toContain(
        "カメラを置いてほかの床か「盤面を戻す」を押した後にそのカメラが消えると1台と数えます。置いてすぐ同じ床を押すか「待った」で消したカメラは数えません。消してもほかの床を押す前にカメラに戻せば数えません。",
      );
      expect(text).toContain("使った回数では点は下がりません。");
      expect(
        within(panel)
          .getAllByRole("figure")
          .map((figure) => figure.querySelector("figcaption")?.textContent),
      ).toEqual([
        "置いてすぐ同じ床を押して消す → 外したカメラ 0台",
        "ほかの床を押してから戻って押して消す → 外したカメラ 1台",
        "戻って押して消してから続けて押してカメラに戻す → 外したカメラ 0台",
        "ほかの床を押してから「待った」で消す → 外したカメラ 1台",
        "置いてすぐ「待った」 → 外したカメラ 0台",
        "置いてすぐ「盤面を戻す」 → 外したカメラ 1台",
      ]);
    });
  });
});
