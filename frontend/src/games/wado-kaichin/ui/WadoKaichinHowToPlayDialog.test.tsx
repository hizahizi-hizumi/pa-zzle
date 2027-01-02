import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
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
      "熟語は本物、動物、物質、物語",
    );
  });

  test.each([
    ["熟語になった2つの漢字", "名", "熟語は3つ 人名・学名・名物"],
    ["訓読みの熟語", "夏", "熟語は1つ 夏物"],
    ["同じ漢字を重ねても", "人", "熟語は2つ 人命・人物"],
  ])(
    "「%s」の例で、漢字を押す前と後に、できている熟語を例の下に出すこと",
    (rule, kanji, expected) => {
      const section = within(getPanel("ルール"))
        .getAllByRole("heading", { level: 3, hidden: true })
        .find((heading) => heading.textContent?.includes(rule))
        ?.closest("section");
      const caption = section?.querySelector("figcaption");
      const before = caption?.textContent;
      fireEvent.click(
        within(section!).getByRole("button", { name: kanji, hidden: true }),
      );
      const after = caption?.textContent;

      expect(before?.trim()).toBe("熟語は無い");
      expect(after).toBe(expected);
    },
  );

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
