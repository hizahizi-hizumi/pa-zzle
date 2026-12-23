import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import {
  LINE_CONNECT_REROUTE_PENALTY,
  LINE_CONNECT_SCORE_MAXIMUMS,
} from "@/games/line-connect/score";
import { LineConnectHowToPlayDialog } from "@/games/line-connect/ui/LineConnectHowToPlayDialog";

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", {
    name: `${LINE_CONNECT_DISPLAY_NAME}の遊び方`,
  });
}

function openTab(name: string): HTMLElement {
  fireEvent.mouseDown(within(getDialog()).getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return within(getDialog()).getByRole("tabpanel", { name });
}

afterEach(cleanup);

describe("LineConnectHowToPlayDialog", () => {
  const onOpenTutorial = vi.fn();

  beforeEach(() => {
    onOpenTutorial.mockReset();
    render(
      <LineConnectHowToPlayDialog
        open
        onClose={vi.fn()}
        onOpenTutorial={onOpenTutorial}
      />,
    );
  });

  test("つなぐこと・交わらないこと・全部埋めることの順に言うこと", () => {
    const rules = within(getDialog())
      .getAllByRole("heading", { level: 3 })
      .slice(0, 3)
      .map((heading) => heading.textContent);

    expect(rules).toEqual([
      "同じ数字の丸どうしを線でつなぎます。",
      "線は交わりません。",
      "全部つないですべてのマスを埋めると完成です。",
    ]);
  });

  test("採点のタブで、満点と引き直しの減点を今の採点規則どおりに言うこと", () => {
    const panel = openTab("採点");
    const text = panel.textContent;

    expect(text).toContain(`速さ ${LINE_CONNECT_SCORE_MAXIMUMS.speed}点`);
    expect(text).toContain(`正確さ ${LINE_CONNECT_SCORE_MAXIMUMS.accuracy}点`);
    expect(text).toContain(`1回 −${LINE_CONNECT_REROUTE_PENALTY}点`);
  });

  test("チュートリアルを開けること", () => {
    fireEvent.click(
      within(getDialog()).getByRole("button", { name: /チュートリアル/ }),
    );

    expect(onOpenTutorial).toHaveBeenCalledOnce();
  });
});
