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
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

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

function listHeadings(panel: HTMLElement, level: number): (string | null)[] {
  return within(panel)
    .getAllByRole("heading", { level })
    .map((heading) => heading.textContent);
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

  test("チュートリアルを開けること", () => {
    fireEvent.click(
      within(getDialog()).getByRole("button", { name: /チュートリアル/ }),
    );

    expect(onOpenTutorial).toHaveBeenCalledOnce();
  });

  test("ルールのタブに、つなぐ・全部埋める・交わらないの順に並べること", () => {
    const rules = listHeadings(openTab("ルール"), 3);

    expect(rules).toEqual([
      "同じ数字の丸どうしを線でつなぎます。",
      "同じ数字の丸どうしをすべてつないで空いたマスがなくなると完成です。",
      "線どうしが交わらないように引きます。引いている線でほかの線を横切ると横切られた線が切れます。",
    ]);
  });

  test("ルールの例に、本番の判定から求めた言葉を添えること", () => {
    const panel = openTab("ルール");

    const names: string[] = [];
    within(panel).getAllByRole("figure", {
      name: (name) => {
        names.push(name);
        return true;
      },
    });

    expect(names).toEqual([
      "つなげる、通れない",
      "完成",
      "未完成・2マス空いている",
      "2の線はつながっている",
    ]);
  });

  test("操作のタブで、下書きの線をほかの引き方と別のまとまりにすること", () => {
    const titles = listHeadings(openTab("操作"), 3);

    expect(titles).toEqual(["引き方", "下書きの線", "やり直し", "キーボード"]);
  });

  test("採点のタブで、満点・減点・0点になる回数を、今の採点規則どおりに言うこと", () => {
    const panel = openTab("採点");

    expect(listHeadings(panel, 3)).toEqual([
      `速さ ${LINE_CONNECT_SCORE_MAXIMUMS.speed}点`,
      `正確さ ${LINE_CONNECT_SCORE_MAXIMUMS.accuracy}点`,
    ]);
    expect(panel.textContent).toContain(
      `1回 −${LINE_CONNECT_REROUTE_PENALTY}点`,
    );
    expect(panel.textContent).toContain(
      `引き直し${Math.ceil(
        LINE_CONNECT_SCORE_MAXIMUMS.accuracy / LINE_CONNECT_REROUTE_PENALTY,
      )}回で0点です。`,
    );
  });

  test("採点のタブの流れの図は、押せない図にすること", () => {
    const panel = openTab("採点");

    const frames = Array.from(panel.querySelectorAll("figure svg")).filter(
      (svg) => svg.querySelector("[data-shown-lines]") !== null,
    );

    expect(frames).toHaveLength(9);
    expect(frames.every((svg) => svg.closest("[inert]") !== null)).toBe(true);
  });

  test("採点のタブの引き直しの図に、本番の数え方で数えた回数を添えること", () => {
    const panel = openTab("採点");

    const captions = within(panel)
      .getAllByRole("figure")
      .map((figure) => figure.querySelector("figcaption")?.textContent);

    expect(captions).toEqual([
      "同じ道筋でつなぎ直す → 引き直し 0回",
      "別の道筋でつなぎ直す → 引き直し 1回",
      `「${PLAY_OPERATION_LABELS.undo}」で戻してから別の道筋でつなぎ直す → 引き直し 1回`,
    ]);
  });
});
