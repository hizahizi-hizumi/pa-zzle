import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  TENTS_ALREADY_PITCHED_REMOVED_TENT_PENALTY,
  TENTS_REMOVED_TENT_PENALTY,
  TENTS_SCORE_MAXIMUMS,
} from "@/games/tents/score";
import { TentsHowToPlayDialog } from "@/games/tents/ui/TentsHowToPlayDialog";

afterEach(cleanup);

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "テントと木の遊び方" });
}

function openTab(name: string): HTMLElement {
  fireEvent.mouseDown(within(getDialog()).getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return within(getDialog()).getByRole("tabpanel", { name });
}

describe("TentsHowToPlayDialog", () => {
  beforeEach(() => {
    render(<TentsHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ゴールの盤面を、1つだけ描くこと", () => {
    const goals = within(getDialog()).getAllByRole("img", {
      name: "ゴールの盤面",
    });

    expect(goals).toHaveLength(1);
  });

  test("ルールのタブで、木とテントの組・2本の木の隣のテント・離すこと・外の数字・テントの足りない木・ふさがった木の順に言うこと", () => {
    const panel = within(getDialog()).getByRole("tabpanel", {
      name: "ルール",
    });

    const rules = within(panel)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);

    expect(rules).toEqual([
      "どの木にも上下左右のどこかにテントを1つ張ります。",
      "テントの隣に木が2本あっても組になるのはどちらか1本だけです。",
      "テントどうしは縦・横・斜めとも1マス以上離します。",
      "どの行にも列にも外の数字と同じ数のテントを張ります。",
      "木と同じ数のテントを張ってもまだテントが足りない木は赤くなります。",
      "上下左右が張らない印・木・盤面の端でふさがった木は赤くなります。",
    ]);
  });

  test("操作のタブを、張り方・やり直し・キーボードのまとまりに分けること", () => {
    const panel = openTab("操作");

    const titles = within(panel)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);

    expect(titles).toEqual(["張り方", "やり直し", "キーボード"]);
  });

  test("操作のタブで、押す・ボタンで切り替える・なぞる・右クリックするの順に、置き方を言うこと", () => {
    const panel = openTab("操作");

    const operations = within(panel)
      .getAllByRole("heading", { level: 4 })
      .map((heading) => heading.textContent);

    expect(operations).toEqual([
      "空き地を押すとテントを張れます。もう一度押すと外れます。",
      "テントを張らないマスには張らない印を付けておけます。盤面の下の点のボタンで「張らない印を付ける」をオンにして空き地を押します。",
      "マスをなぞると通った空き地に張らない印が付きます。",
      "空き地を右クリックすると張らない印を付けられます。テントや張らない印を右クリックすると空き地に戻ります。",
    ]);
  });

  test("採点のタブで、満点と減点を score.ts の値から示すこと", () => {
    const panel = openTab("採点");

    const text = panel.textContent ?? "";

    expect(text).toContain(`${TENTS_SCORE_MAXIMUMS.accuracy}点`);
    expect(text).toContain(`${TENTS_SCORE_MAXIMUMS.speed}点`);
    expect(text).toContain(`1個 −${TENTS_REMOVED_TENT_PENALTY}点`);
    expect(text).toContain(
      `1個 −${TENTS_ALREADY_PITCHED_REMOVED_TENT_PENALTY}点`,
    );
  });
});
