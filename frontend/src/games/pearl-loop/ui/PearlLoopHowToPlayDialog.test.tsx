import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  PEARL_LOOP_SCORE_MAXIMUMS,
  PEARL_LOOP_SPEED_ZERO_SCORE_RATIO,
} from "@/games/pearl-loop/score";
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

  test("ルールのタブで、黒い真珠・白い真珠・輪・枝分かれ・残った糸の順に言うこと", () => {
    const panel = screen.getByRole("tabpanel", { name: "ルール" });

    const rules = within(panel)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);

    expect(rules).toEqual([
      "黒い真珠では糸を曲げます。真珠のすぐ前と次のマスはまっすぐ通します。",
      "白い真珠では糸をまっすぐ通します。真珠のすぐ前か次のマスで曲げます。",
      "全部の真珠を通る1つの輪を作ります。",
      "糸は枝分かれさせずにつなぎます。",
      "輪につながっていない糸は残さず消します。",
    ]);
  });

  test("縁取りが答え合わせではないことを、2つの真珠の決まりを言った後に言うこと", () => {
    const panel = screen.getByRole("tabpanel", { name: "ルール" });

    expect(panel.textContent).toContain(
      "黒い真珠も白い真珠も決まりに合うと縁取りが付きます。縁取りが付いても答えと同じ通し方とは限りません。",
    );
  });

  test("操作のタブで、なぞる・延ばす・押す・×を付ける切り替えの操作に1つずつ触れる例を置くこと", () => {
    const panel = openTab("操作");

    const boards = within(panel).getAllByRole("group", {
      name: "真珠つなぎ盤面 2行4列",
    });
    const headings = within(panel).getAllByRole("heading", { level: 4 });

    expect(boards).toHaveLength(4);
    expect(headings).toHaveLength(4);
  });

  test("採点のタブで、速さの満点と0点になる時間を score.ts の値で言うこと", () => {
    const panel = openTab("採点");

    const heading = within(panel).getByRole("heading", { level: 3 });

    expect(heading.textContent).toBe(
      `速さ ${PEARL_LOOP_SCORE_MAXIMUMS.speed}点`,
    );
    expect(panel.textContent).toContain(
      `基準時間の${PEARL_LOOP_SPEED_ZERO_SCORE_RATIO}倍で0点です。`,
    );
  });
});
