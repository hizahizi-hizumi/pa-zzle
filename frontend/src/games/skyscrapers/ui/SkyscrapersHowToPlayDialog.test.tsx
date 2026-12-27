import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import {
  SKYSCRAPERS_RETRACTION_PENALTY,
  SKYSCRAPERS_SCORE_MAXIMUMS,
} from "@/games/skyscrapers/score";
import { SkyscrapersHowToPlayDialog } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog";

afterEach(cleanup);

function getPanel(name: string): HTMLElement {
  return within(
    screen.getByRole("dialog", { name: "ビルディングパズルの遊び方" }),
  ).getByRole("tabpanel", { name });
}

function openTab(name: string): void {
  fireEvent.mouseDown(screen.getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
}

describe("SkyscrapersHowToPlayDialog", () => {
  beforeEach(() => {
    render(<SkyscrapersHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ルールのタブで、見えるビルの数・違う高さ・数字の色の3つのルールを、触れる例を添えて言うこと", () => {
    const panel = getPanel("ルール");

    const headings = within(panel)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);
    const examples = within(panel).getAllByRole("button", {
      name: "例を元に戻す",
    });

    expect(headings).toEqual([
      "外の数字の所から数字と同じ数のビルが見えるように建てます。",
      "どの行もどの列もビルの高さが全部違うように建てます。",
      "行や列にビルが全部建つと外の数字の色が変わります。見えるビルの数と合えば薄くなります。合わなければ赤くなります。",
    ]);
    expect(examples).toHaveLength(3);
  });

  test("操作のタブを、建て方・見えるビルの確かめ方・メモ・やり直し・キーボードのまとまりに分けること", () => {
    openTab("操作");

    const headings = within(getPanel("操作"))
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);

    expect(headings).toEqual([
      "建て方",
      "見えるビルを確かめる",
      "メモ",
      "やり直し",
      "キーボード",
    ]);
  });

  test("採点のタブで、満点と減点を score.ts の値から示すこと", () => {
    openTab("採点");

    const text = getPanel("採点").textContent;

    expect(text).toContain(`${SKYSCRAPERS_SCORE_MAXIMUMS.speed}点`);
    expect(text).toContain(`${SKYSCRAPERS_SCORE_MAXIMUMS.accuracy}点`);
    expect(text).toContain(`1回 −${SKYSCRAPERS_RETRACTION_PENALTY}点`);
  });
});
