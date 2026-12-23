import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { LoopPuzzleHowToPlayDialog } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog";

afterEach(cleanup);

function openTab(name: string): HTMLElement {
  fireEvent.mouseDown(screen.getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return screen.getByRole("tabpanel", { name });
}

describe("LoopPuzzleHowToPlayDialog", () => {
  const onOpenTutorial = vi.fn();

  beforeEach(() => {
    render(
      <LoopPuzzleHowToPlayDialog
        open
        onClose={vi.fn()}
        onOpenTutorial={onOpenTutorial}
      />,
    );
  });

  test("ルールのタブで、数字・線・輪の順に言うこと", () => {
    const panel = screen.getByRole("tabpanel", { name: "ルール" });

    const rules = within(panel)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);

    expect(rules).toEqual([
      "数字はそのマスのまわりに引く線の本数です。",
      "線は枝分かれも行き止まりもしません。",
      "全部の線で輪を1つだけ作ります。",
    ]);
  });

  test("操作のタブで、押すたびの変わり方を順に見せること", () => {
    const panel = openTab("操作");

    const states = within(panel)
      .getAllByRole("img")
      .map((figure) => figure.getAttribute("aria-label"));

    expect(states).toEqual(["空白", "線", "×"]);
  });

  test("採点のタブで、速さが100点であることを言うこと", () => {
    const panel = openTab("採点");

    const heading = within(panel).getByRole("heading", { level: 3 });

    expect(heading.textContent).toContain("速さ");
    expect(heading.textContent).toContain("100点");
  });
});
