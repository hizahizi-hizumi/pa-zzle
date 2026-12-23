import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { PearlLoopHowToPlayDialog } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog";

afterEach(cleanup);

function openTab(name: string): HTMLElement {
  fireEvent.mouseDown(screen.getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return screen.getByRole("tabpanel", { name });
}

describe("PearlLoopHowToPlayDialog", () => {
  beforeEach(() => {
    render(
      <PearlLoopHowToPlayDialog
        open
        onClose={vi.fn()}
        onOpenTutorial={vi.fn()}
      />,
    );
  });

  test("ルールのタブで、黒い真珠・白い真珠・輪の順に言うこと", () => {
    const panel = screen.getByRole("tabpanel", { name: "ルール" });

    const rules = within(panel)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);

    expect(rules).toEqual([
      "黒い真珠では曲がり、すぐ前と次のマスはまっすぐ通します。",
      "白い真珠はまっすぐ通し、すぐ前か次のマスで曲がります。",
      "全部の真珠を通る輪を1つだけ作ります。",
    ]);
  });

  test("操作のタブで、境目を押したときの変わり方を見せること", () => {
    const panel = openTab("操作");

    const states = within(panel)
      .getAllByRole("img")
      .map((figure) => figure.getAttribute("aria-label"));

    expect(states).toEqual(["空白", "×"]);
  });

  test("採点のタブで、速さが100点であることを言うこと", () => {
    const panel = openTab("採点");

    const heading = within(panel).getByRole("heading", { level: 3 });

    expect(heading.textContent).toContain("速さ");
    expect(heading.textContent).toContain("100点");
  });
});
