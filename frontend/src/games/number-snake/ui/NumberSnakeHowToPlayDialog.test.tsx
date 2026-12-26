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

  test("ルールのタブを、続く数字の隣り合い方から始め、解き方のコツで終えること", () => {
    const rules = listHeadings(
      within(getDialog()).getByRole("tabpanel", { name: "ルール" }),
    );

    expect(rules).toEqual([
      "続く数字が縦・横・斜めのどれかで隣り合うように入れます。",
      "全部のマスに数字を1つずつ入れます。9マスの盤面なら1から9までが1つずつ入ります。",
      "道が斜めに交わるように数字をつなぐこともできます。",
      "続く数字を離れたマスに置くと両方の数字が赤で示されます。",
      "解き方のコツ",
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

  test("採点のタブで、置き直しに数える流れと数えない流れを並べること", () => {
    const counts = Array.from(
      openTab("採点").querySelectorAll("figcaption"),
      (caption) => caption.textContent?.match(/置き直し (\d+回)$/)?.[1],
    );

    expect(counts).toEqual(["1回", "1回", "0回", "0回", "0回", "1回"]);
  });

  test("採点のタブの図を、押せない図にすること", () => {
    const touchable = Array.from(
      openTab("採点").querySelectorAll("button"),
    ).filter((button) => button.closest("[inert]") === null);

    expect(touchable).toEqual([]);
  });

  test("チュートリアルを開く操作を知らせること", () => {
    fireEvent.click(
      within(getDialog()).getByRole("button", { name: /チュートリアル/ }),
    );

    expect(onOpenTutorial).toHaveBeenCalledOnce();
  });
});
