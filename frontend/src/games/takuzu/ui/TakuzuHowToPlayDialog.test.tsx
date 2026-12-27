import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";
import {
  TAKUZU_CORRECTION_PENALTY,
  TAKUZU_RESTART_PENALTY,
  TAKUZU_SCORE_MAXIMUMS,
  TAKUZU_UNDO_PENALTY,
} from "@/games/takuzu/score";
import { TakuzuHowToPlayDialog } from "@/games/takuzu/ui/TakuzuHowToPlayDialog";

afterEach(cleanup);

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "バイナリパズルの遊び方" });
}

function openTab(name: string): HTMLElement {
  fireEvent.mouseDown(within(getDialog()).getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return within(getDialog()).getByRole("tabpanel", { name });
}

function readKeyRows(
  panel: HTMLElement,
): { keys: string[]; description: string }[] {
  const terms = within(panel).getAllByRole("term");
  const definitions = within(panel).getAllByRole("definition");
  return terms.map((term, index) => ({
    keys: [...term.querySelectorAll("kbd")].map((key) => key.textContent ?? ""),
    description: definitions[index]?.textContent ?? "",
  }));
}

function listSectionTitles(panel: HTMLElement): (string | null)[] {
  return within(panel)
    .getAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);
}

describe("TakuzuHowToPlayDialog", () => {
  describe("開いた場合", () => {
    beforeEach(() => {
      render(<TakuzuHowToPlayDialog open onClose={vi.fn()} />);
    });

    test("入口に、ゴールの盤面を見せること", () => {
      const goals = within(getDialog()).queryAllByRole("img", {
        name: "ゴールの盤面",
      });

      expect(goals).toHaveLength(1);
    });

    test("操作のタブを、入れ方・やり直し・キーボードのまとまりに分けること", () => {
      const panel = openTab("操作");

      const titles = listSectionTitles(panel);

      expect(titles).toEqual(["入れ方", "やり直し", "キーボード"]);
    });

    test("採点のタブで、結果画面と同じ順と満点の見出しを並べること", () => {
      const panel = openTab("採点");

      const titles = listSectionTitles(panel);

      expect(titles).toEqual([
        `正確さ ${TAKUZU_SCORE_MAXIMUMS.accuracy}点`,
        `速さ ${TAKUZU_SCORE_MAXIMUMS.speed}点`,
      ]);
    });

    test("採点のタブで、正確さで数えるものを結果画面の採点基準と同じ順に score.ts と同じ1回ごとの減点を添えて並べ、速さに基準時間の項目を置くこと", () => {
      const panel = openTab("採点");

      const measures = within(panel)
        .getAllByRole("listitem")
        .map((item) => item.firstElementChild?.textContent);

      expect(measures).toEqual([
        `置き直し 1回 −${TAKUZU_CORRECTION_PENALTY}点`,
        `${PLAY_OPERATION_LABELS.restart} 1回 −${TAKUZU_RESTART_PENALTY}点`,
        `${PLAY_OPERATION_LABELS.undo} 1回 −${TAKUZU_UNDO_PENALTY}点`,
        "基準時間",
      ]);
    });

    test("採点のタブの置き直しの図に、押し方ごとの数え方を添えること", () => {
      const panel = openTab("採点");

      const captions = within(panel)
        .getAllByRole("figure")
        .map((figure) => figure.querySelector("figcaption")?.textContent);

      expect(captions).toEqual([
        "同じマスを続けて押す → 置き直し 0回",
        "ほかのマスから戻って変える → 置き直し 1回",
      ]);
    });

    test("操作のタブのキーボードの表に、キーと説明の組を並べること", () => {
      const panel = openTab("操作");

      const rows = readKeyRows(panel);

      expect(rows).toEqual([
        { keys: ["Tab"], description: "盤面まで進みます。" },
        { keys: ["↑", "↓", "←", "→"], description: "マスを選びます。" },
        {
          keys: ["Enter", "Space"],
          description: "選んだマスを空き・0・1の順に変えます。",
        },
        { keys: ["0"], description: "0を入れます。" },
        { keys: ["1"], description: "1を入れます。" },
        { keys: ["Delete", "Backspace"], description: "空きにします。" },
      ]);
    });
  });
});
