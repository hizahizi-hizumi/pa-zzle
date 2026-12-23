import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  calculateShikakuAccuracyScore,
  SHIKAKU_SCORE_MAXIMUMS,
} from "@/games/shikaku/score";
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

function listHeadings(panel: HTMLElement, level: number) {
  return within(panel)
    .getAllByRole("heading", { level })
    .map((heading) => heading.textContent);
}

describe("ShikakuHowToPlayDialog", () => {
  const onOpenTutorial = vi.fn();

  beforeEach(() => {
    render(
      <ShikakuHowToPlayDialog
        open
        onClose={vi.fn()}
        onOpenTutorial={onOpenTutorial}
      />,
    );
  });

  test("入口に、ゴールの盤面と、チュートリアルを開くボタンを置くこと", () => {
    fireEvent.click(screen.getByRole("button", { name: /チュートリアル/ }));

    const goal = screen.getByRole("img", { name: "ゴールの盤面" });

    expect(goal).toBeDefined();
    expect(onOpenTutorial).toHaveBeenCalledTimes(1);
  });

  test("ルールのタブで、マスの数・数字は1つ・余りなく・部屋になった四角の順に言うこと", () => {
    const rules = listHeadings(openTab("ルール"), 3);

    expect(rules).toEqual([
      "数字とマスの数が同じ四角に盤面を切り分けます。",
      "全ての四角に数字が1つだけ入るように盤面を切り分けます。",
      "盤面を余りなく切り分けます。",
      "部屋になった四角でも場所が違うことがあります。",
    ]);
  });

  test("ルールの例に、できる形とできない形（余りなくは途中の形）の判定を添えること", () => {
    const verdicts = within(openTab("ルール"))
      .getAllByRole("figure")
      .map((figure) => figure.getAttribute("aria-labelledby"))
      .map((id) => document.getElementById(id ?? ""))
      .map(
        (caption) =>
          caption?.querySelector(
            '[data-how-to-play-caption-layer][aria-hidden="false"]',
          )?.textContent,
      );

    expect(verdicts).toEqual([
      "6マス",
      "4マス",
      "数字が1つ",
      "数字が2つ",
      "余りなし",
      "途中",
      "余りも分けられる",
      "余りを分けられない",
    ]);
  });

  test("操作のタブを、引き方・やり直し・キーボードのまとまりに分け、引く・引くのをやめる・重ねる・消すの順に言うこと", () => {
    const panel = openTab("操作");

    const sections = listHeadings(panel, 3);

    expect(sections).toEqual(["四角の引き方", "やり直し", "キーボード"]);
    expect(listHeadings(panel, 4)).toEqual([
      "引きたい四角の角のマスから反対の角のマスまでなぞって離すと四角が引けます。",
      "引くのをやめるときはなぞり始めたマスまで戻って離します。",
      "引いてある四角に重ねて新しい四角を引くと重なった前の四角が消えます。",
      "四角を押すと消えます。",
    ]);
    expect(panel.textContent).toContain("6マスなぞっている間は");
    expect(panel.textContent).toContain(
      "「待った」を押すと1つ前の盤面に戻ります。時間と採点に使う置き違いの数は戻りません。",
    );
  });

  test("採点のタブで、結果画面と同じ順と満点を示し、正確さの下がり方を score.ts の式から言うこと", () => {
    const panel = openTab("採点");

    const items = listHeadings(panel, 3);

    expect(items).toEqual([
      `正確さ ${SHIKAKU_SCORE_MAXIMUMS.accuracy}点`,
      `速さ ${SHIKAKU_SCORE_MAXIMUMS.speed}点`,
    ]);
    expect(panel.textContent).toContain(
      `四角が10個の問題なら置き違い1回で${calculateShikakuAccuracyScore(1, 10)}点・3回で${calculateShikakuAccuracyScore(3, 10)}点・10回で${calculateShikakuAccuracyScore(10, 10)}点に下がります。`,
    );
  });

  test("採点のタブで、待ったと盤面を戻すは、消した四角が置き違いになりうるが、押した回数では下がらないと言うこと", () => {
    const text = openTab("採点").textContent;

    expect(text).toContain(
      "「待った」・「盤面を戻す」部屋になった四角が消えたまま完成すると置き違いに数えます。押した回数では点は下がりません。",
    );
  });

  test("置き違いの流れの図に、本番の session で数えた回数を添えること", () => {
    const captions = within(openTab("採点"))
      .getAllByRole("figure")
      .map((figure) => figure.querySelector("figcaption")?.textContent);

    expect(captions).toEqual([
      "違う形で部屋になって「待った」で戻す → 置き違い 1回",
      "消してから同じ四角を引く → 置き違い 0回",
      "赤い四角を引いて消す → 置き違い 0回",
    ]);
  });
});
