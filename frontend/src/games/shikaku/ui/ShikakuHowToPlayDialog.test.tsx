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

  test("ルールのタブで、マスの数・数字は1つ・余りなく・包まれた四角の順に言うこと", () => {
    const rules = listHeadings(openTab("ルール"), 3);

    expect(rules).toEqual([
      "数字と同じマスの数の四角に切ります。",
      "どの四角にも数字を1つだけ入れます。",
      "盤面を余りなく切り分けます。",
      "銀紙に包まれても正しい場所とは限りません。",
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
      "残りも切れる",
      "残りが切れない",
    ]);
  });

  test("操作のタブを、引き方・やり直し・キーボードのまとまりに分け、引く・重ねる・消すの順に言うこと", () => {
    const panel = openTab("操作");

    const sections = listHeadings(panel, 3);

    expect(sections).toEqual(["四角の引き方", "やり直し", "キーボード"]);
    expect(listHeadings(panel, 4)).toEqual([
      "端のマスから反対の端のマスまでなぞって離すと四角が引けます。",
      "ほかの四角に重ねて引くと前の四角は消えます。",
      "四角を押すと消えます。",
    ]);
    expect(panel.textContent).toContain(
      "引くのをやめるときは始めのマスまで戻って離します。",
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
      `四角の数と同じ回数置き違えると${calculateShikakuAccuracyScore(20, 20)}点です。`,
    );
  });

  test("置き違いの流れの図に、本番の session で数えた回数を添えること", () => {
    const captions = within(openTab("採点"))
      .getAllByRole("figure")
      .map((figure) => figure.querySelector("figcaption")?.textContent);

    expect(captions).toEqual([
      "包まれた四角を別の形に引き直す → 置き違い 1回",
      "消してから同じ形に引く → 置き違い 0回",
      "赤い四角を消す → 置き違い 0回",
    ]);
  });
});
