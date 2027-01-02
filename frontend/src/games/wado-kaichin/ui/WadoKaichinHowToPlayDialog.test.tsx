import { cleanup, render, screen, within } from "@testing-library/react";
import { WADO_KAICHIN_SCORE_MAXIMUMS } from "@/games/wado-kaichin/score";
import { WadoKaichinHowToPlayDialog } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog";

afterEach(cleanup);

function readHeadings(panelName: string): (string | null)[] {
  return within(screen.getByRole("tabpanel", { name: panelName, hidden: true }))
    .getAllByRole("heading", { level: 3, hidden: true })
    .map((heading) => heading.textContent);
}

describe("WadoKaichinHowToPlayDialog", () => {
  beforeEach(() => {
    render(<WadoKaichinHowToPlayDialog open onClose={vi.fn()} />);
  });

  test.each([
    [
      "ルール",
      ["左と上の漢字の後ろ、右と下の漢字の前に続けて2字の熟語を4つ作ります。"],
    ],
    ["操作", ["漢字の入れ方", "やり直し", "キーボード"]],
    [
      "採点",
      [
        `速さ ${WADO_KAICHIN_SCORE_MAXIMUMS.speed}点`,
        `正確さ ${WADO_KAICHIN_SCORE_MAXIMUMS.accuracy}点`,
      ],
    ],
  ])("「%s」のタブで、見出しを順に出すこと", (panelName, expected) => {
    const headings = readHeadings(panelName);

    expect(headings).toEqual(expected);
  });
});
