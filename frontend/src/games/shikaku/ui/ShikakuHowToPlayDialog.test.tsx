import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { ShikakuHowToPlayDialog } from "@/games/shikaku/ui/ShikakuHowToPlayDialog";

afterEach(cleanup);

function openTab(name: string): HTMLElement {
  const dialog = screen.getByRole("dialog", { name: "四角に切れの遊び方" });
  fireEvent.mouseDown(within(dialog).getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return within(dialog).getByRole("tabpanel", { name });
}

describe("ShikakuHowToPlayDialog", () => {
  beforeEach(() => {
    render(<ShikakuHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ルールのタブで、3つの決まりを、合う例と合わない例を添えて言うこと", () => {
    const panel = openTab("ルール");

    const rules = within(panel)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);
    const examples = within(panel).getAllByRole("img", { name: "例の盤面" });

    expect(rules).toEqual([
      "数字は四角のマスの数です。",
      "どの四角にも数字を1つだけ入れます。",
      "盤面を余りなく切り分けます。",
    ]);
    expect(examples).toHaveLength(6);
  });

  test("操作のタブで、引く・消す・重ねて引き直す操作を言うこと", () => {
    const panel = openTab("操作");

    const text = panel.textContent ?? "";

    expect(text).toContain("端のマスから端のマスへなぞると四角ができます。");
    expect(text).toContain("四角を押すと消えます。");
    expect(text).toContain("重ねて引くと前の四角は消えます。");
  });

  test("採点のタブで、正確さと速さの満点と、何で下がるかを示すこと", () => {
    const panel = openTab("採点");

    const text = panel.textContent ?? "";

    expect(text).toContain("60点置き違いが無ければ満点です。");
    expect(text).toContain("40点問題ごとの基準時間以内なら満点です。");
  });
});
