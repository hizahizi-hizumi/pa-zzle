import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { SolitaireHowToPlayDialog } from "@/games/solitaire/ui/SolitaireHowToPlayDialog";

afterEach(cleanup);

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "ソリティアの遊び方" });
}

function openTab(name: string): HTMLElement {
  fireEvent.mouseDown(within(getDialog()).getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return within(getDialog()).getByRole("tabpanel", { name });
}

/** 文節に分けて描いた文のうち、`text` を含む文の要素。文節ごとの要素ではなく、文をまとめた要素を返す。 */
function getSentences(container: HTMLElement, text: string): HTMLElement[] {
  return within(container).getAllByText(
    (_, element) =>
      element !== null &&
      (element.textContent ?? "").includes(text) &&
      [...element.children].every(
        (child) => !(child.textContent ?? "").includes(text),
      ),
  );
}

/** 図の下に見えている言葉。入れ替える言葉の層のうち、見せている層だけを読む。 */
function readShownCaptions(panel: HTMLElement): string[] {
  return [
    ...panel.querySelectorAll<HTMLElement>(
      '[data-how-to-play-caption-layer]:not([aria-hidden="true"])',
    ),
  ].map((layer) => layer.textContent ?? "");
}

describe("SolitaireHowToPlayDialog", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: false })),
    );
    render(<SolitaireHowToPlayDialog open onClose={vi.fn()} />);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("入口に、本番の盤面部品で描いたゴールの盤面を見せること", () => {
    const goal = within(getDialog()).getByRole("img", { name: "ゴールの盤面" });

    expect(goal).toBeTruthy();
  });

  test("入口の文で、配ったときの列の札と山札の枚数を言うこと", () => {
    const [description] = getSentences(getDialog(), "パズルです。").map(
      (sentence) => sentence.textContent,
    );

    expect(description).toContain(
      "7つの列には左から1枚〜7枚の札がすべて表を向いて並んでいます。",
    );
    expect(description).toContain("残りの24枚は山札に重ねてあります。");
  });

  describe("ルールのタブを開いた場合", () => {
    let rules: HTMLElement;

    beforeEach(() => {
      rules = openTab("ルール");
    });

    test("ルールの例の言葉を、本番の判定から求めて添えること", () => {
      const captions = readShownCaptions(rules);

      expect(captions).toEqual([
        "・同じ色",
        "・数違い",
        "置ける、置けない",
        "9♠から\n3枚が動く",
        "8♥から\n2枚が動く",
        "・奥のK",
        "・Kでない",
        "置ける、置けない",
        "運べる",
        "運べない",
        "置ける",
        "置けない",
      ]);
    });

    test("例外と言い足しは、一文の見出しに入れず、見出しの下の文で言うこと", () => {
      const headings = within(rules)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent);

      const notes = getSentences(
        rules,
        "列のいちばん奥にあるKは空いた列へ動かせません。",
      ).map((note) => note.tagName);

      expect(headings).toContain("空いた列にはKから置けます。");
      expect(notes).toEqual(["P"]);
    });
  });

  describe("操作のタブを開いた場合", () => {
    let operations: HTMLElement;

    beforeEach(() => {
      operations = openTab("操作");
    });

    test("メニューに、盤面を戻すと別の問題だけを載せ、リセットを載せないこと", () => {
      const items = ["盤面を戻す", "別の問題", "リセット"].map(
        (name) => within(operations).queryByText(name) !== null,
      );

      expect(items).toEqual([true, true, false]);
    });

    test("状態の知らせを、プレイ画面と同じ言葉の見出しで載せること", () => {
      const heading = within(operations).getByRole("heading", {
        name: "組札へ運べない",
      });

      expect(heading).toBeTruthy();
    });
  });

  describe("採点のタブを開いた場合", () => {
    let scoring: HTMLElement;

    beforeEach(() => {
      scoring = openTab("採点");
    });

    test("安定性60点と速さ40点を載せること", () => {
      const headings = within(scoring)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent);

      expect(headings).toEqual(["安定性 60点", "速さ 40点"]);
    });

    test("安定性が0点になる取り消した手の数を言うこと", () => {
      const leads = getSentences(scoring, "満点から下がります。").map(
        (lead) => lead.textContent,
      );

      expect(leads).toEqual([
        "1手取り消すごとに満点から下がります。30手取り消すと0点です。",
      ]);
    });
  });
});
