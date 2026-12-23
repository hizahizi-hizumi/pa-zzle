import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { FLEET_PUZZLE_SCORE_MAXIMUMS } from "@/games/fleet-puzzle/score";
import { FleetPuzzleHowToPlayDialog } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog";

afterEach(cleanup);

describe("FleetPuzzleHowToPlayDialog", () => {
  beforeEach(() => {
    render(<FleetPuzzleHowToPlayDialog open onClose={vi.fn()} />);
  });

  function getDialog(): HTMLElement {
    return screen.getByRole("dialog", { name: "戦艦パズルの遊び方" });
  }

  function openTab(name: string): HTMLElement {
    fireEvent.mouseDown(within(getDialog()).getByRole("tab", { name }), {
      button: 0,
      ctrlKey: false,
    });
    return within(getDialog()).getByRole("tabpanel", { name });
  }

  test("ルールのタブで、数字・船の並び方・見えている形の順に言うこと", () => {
    const panel = within(getDialog()).getByRole("tabpanel", { name: "ルール" });

    const rules = within(panel)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);

    expect(rules).toEqual([
      "数字はその行や列にある船のマスの数です。",
      "船は縦か横にまっすぐで斜めにもくっつきません。",
      "最初から見えている船は形も手がかりです。",
    ]);
  });

  test("操作のタブで、押す・なぞる・数字を押す操作を言うこと", () => {
    const text = openTab("操作").textContent ?? "";

    expect(text).toContain("マスは押すたびに船・海・空白の順に変わります。");
    expect(text).toContain("なぞると始めたマスと同じものがまっすぐ続きます。");
    expect(text).toContain("置いた船や海の続きをなぞると空白に戻ります。");
    expect(text).toContain(
      "船の数が合った数字を押すと残りの空白が海になります。",
    );
  });

  test("採点のタブで、満点を score.ts の値から示すこと", () => {
    const text = openTab("採点").textContent ?? "";

    expect(text).toContain(`${FLEET_PUZZLE_SCORE_MAXIMUMS.speed}点`);
  });
});
