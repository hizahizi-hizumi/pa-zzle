import { cleanup, render, screen, within } from "@testing-library/react";
import dictionaryJson from "@/games/wado-kaichin/problem/dictionary.json";
import { wadoKaichinDictionaryFile } from "@/games/wado-kaichin/problem/dictionary-file";
import { WADO_KAICHIN_SCORE_MAXIMUMS } from "@/games/wado-kaichin/score";
import { WadoKaichinHowToPlayDialog } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog";

wadoKaichinDictionaryFile.store(dictionaryJson);

afterEach(cleanup);

function getPanel(name: string): HTMLElement {
  return screen.getByRole("tabpanel", { name, hidden: true });
}

describe("WadoKaichinHowToPlayDialog", () => {
  beforeEach(() => {
    render(<WadoKaichinHowToPlayDialog open onClose={vi.fn()} />);
  });

  test.each([
    ["操作", ["漢字の入れ方", "キーボード", "やり直し"]],
    [
      "採点",
      [
        `速さ ${WADO_KAICHIN_SCORE_MAXIMUMS.speed}点`,
        `正確さ ${WADO_KAICHIN_SCORE_MAXIMUMS.accuracy}点`,
      ],
    ],
  ])("「%s」のタブで、見出しを順に出すこと", (panelName, expected) => {
    const headings = within(getPanel(panelName))
      .getAllByRole("heading", { level: 3, hidden: true })
      .map((heading) => heading.textContent);

    expect(headings).toEqual(expected);
  });

  test("ルールの最初の図で、4つとも熟語になった硬貨を見せること", () => {
    const [coin] = within(getPanel("ルール")).getAllByRole("img", {
      hidden: true,
    });

    expect(coin?.getAttribute("aria-label")).toContain(
      "熟語は毎日、今日、日本、日時",
    );
  });

  test("続きのある漢字の並びの例で、添える字数が並んだ漢字の数と同じであること", () => {
    const groups = within(getPanel("操作")).getAllByRole("group", {
      name: "候補の漢字",
      hidden: true,
    });
    const longest = Math.max(
      ...groups.map((group) => group.querySelectorAll("button").length),
    );

    expect(getPanel("操作").textContent).toContain(
      `「こう」と読む漢字は${longest}字`,
    );
  });

  test("同じ漢字を入れ直した図で、数を2個と示すこと", () => {
    const figure = within(getPanel("採点")).getByRole("figure", {
      hidden: true,
    });

    expect(figure.textContent).toContain("合わなかった字 2個");
  });
});
