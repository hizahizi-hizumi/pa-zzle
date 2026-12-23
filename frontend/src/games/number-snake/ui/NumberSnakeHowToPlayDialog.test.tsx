import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  NUMBER_SNAKE_CORRECTION_PENALTY,
  NUMBER_SNAKE_SCORE_MAXIMUMS,
} from "@/games/number-snake/score";
import { NumberSnakeHowToPlayDialog } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog";

afterEach(cleanup);

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "ナンバースネークの遊び方" });
}

function openTab(name: string): HTMLElement {
  fireEvent.mouseDown(within(getDialog()).getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return within(getDialog()).getByRole("tabpanel", { name });
}

function listHeadings(panel: HTMLElement): (string | null)[] {
  return within(panel)
    .getAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);
}

describe("NumberSnakeHowToPlayDialog", () => {
  const onOpenTutorial = vi.fn();

  beforeEach(() => {
    onOpenTutorial.mockClear();
    render(
      <NumberSnakeHowToPlayDialog
        open
        onClose={vi.fn()}
        onOpenTutorial={onOpenTutorial}
      />,
    );
  });

  test("ルールのタブで、全部のマスに入れることと、続く数字の隣り合い方を言うこと", () => {
    const rules = listHeadings(
      within(getDialog()).getByRole("tabpanel", { name: "ルール" }),
    );

    expect(rules).toEqual([
      "全部のマスに1から最後の数字までを1つずつ入れます。",
      "続く数字は縦・横・斜めのどれかで隣り合わせます。",
    ]);
  });

  test("操作のタブを、置き方・やり直し・キーボードに分けること", () => {
    const titles = listHeadings(openTab("操作"));

    expect(titles).toEqual(["置き方", "やり直し", "キーボード"]);
  });

  test("採点のタブで、満点と減点を score.ts の値から示すこと", () => {
    const text = openTab("採点").textContent ?? "";

    expect(text).toContain(`${NUMBER_SNAKE_SCORE_MAXIMUMS.speed}点`);
    expect(text).toContain(`${NUMBER_SNAKE_SCORE_MAXIMUMS.accuracy}点`);
    expect(text).toContain(`1回 −${NUMBER_SNAKE_CORRECTION_PENALTY}点`);
  });

  test("チュートリアルを開く操作を知らせること", () => {
    fireEvent.click(
      within(getDialog()).getByRole("button", { name: /チュートリアル/ }),
    );

    expect(onOpenTutorial).toHaveBeenCalledOnce();
  });
});
