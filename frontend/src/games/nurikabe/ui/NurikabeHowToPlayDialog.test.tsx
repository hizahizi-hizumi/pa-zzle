import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  NURIKABE_SCORE_MAXIMUMS,
  NURIKABE_SEA_ERASURE_PENALTY,
} from "@/games/nurikabe/score";
import { NurikabeHowToPlayDialog } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog";

afterEach(cleanup);

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "ぬりかべの遊び方" });
}

function openTab(name: string): HTMLElement {
  fireEvent.mouseDown(within(getDialog()).getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return within(getDialog()).getByRole("tabpanel", { name });
}

function listSectionTitles(panel: HTMLElement): (string | null)[] {
  return within(panel)
    .getAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);
}

describe("NurikabeHowToPlayDialog", () => {
  beforeEach(() => {
    render(<NurikabeHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("入口に、ゴールの盤面を見せること", () => {
    const goals = within(getDialog()).queryAllByRole("img", {
      name: "ゴールの盤面",
    });

    expect(goals).toHaveLength(1);
  });

  test("ルールのタブで、決まりごとに、できる形とできない形の順に判定を添えること", () => {
    const panel = openTab("ルール");

    const verdicts = within(panel)
      .getAllByRole("figure")
      .map((figure) =>
        Array.from(
          figure.querySelectorAll(
            '[data-how-to-play-caption-layer][aria-hidden="false"], [data-how-to-play-verdict-reason]',
          ),
          (part) => part.textContent,
        ).join(""),
      );

    expect(verdicts).toEqual([
      "できる",
      "できない・数字より少ない",
      "できる",
      "できない・数字が2つ以上",
      "できる",
      "できない・数字の無い島",
      "できる",
      "できない・切れた海",
      "できる",
      "できない・2×2の海",
      "途中",
      "できない・数字より多い",
      "変えられない",
    ]);
  });

  test("操作のタブを、塗り方・やり直し・キーボードのまとまりに分けること", () => {
    const panel = openTab("操作");

    const titles = listSectionTitles(panel);

    expect(titles).toEqual(["塗り方", "やり直し", "キーボード"]);
  });

  test("採点のタブで、結果画面と同じ順と満点の見出しを並べること", () => {
    const panel = openTab("採点");

    const titles = listSectionTitles(panel);

    expect(titles).toEqual([
      `正確さ ${NURIKABE_SCORE_MAXIMUMS.accuracy}点`,
      `速さ ${NURIKABE_SCORE_MAXIMUMS.speed}点`,
    ]);
  });

  test("採点のタブで、score.ts と同じ1マスごとの減点を消した海に添えること", () => {
    const panel = openTab("採点");

    const measures = within(panel)
      .getAllByRole("listitem")
      .map((item) => item.firstElementChild?.textContent);

    expect(measures).toEqual([
      `消した海 1マス −${NURIKABE_SEA_ERASURE_PENALTY}点`,
      "「盤面を戻す」",
      "基準時間",
    ]);
  });
});
