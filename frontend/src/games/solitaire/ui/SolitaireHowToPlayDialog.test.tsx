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

/** 操作のタブのメニューの図に並べた、項目の名前と文。読み上げと同じく、名前と文を「：」でつないで読む。 */
function readMenuOperations(panel: HTMLElement): string[] {
  return within(panel)
    .getAllByRole("paragraph")
    .map((paragraph) => paragraph.textContent ?? "")
    .filter((text) => /^[^「：]+：/.test(text));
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

  test("入口の文で、組札・列・山札の呼び名を本番の盤面の場所と結びつけること", () => {
    const [description] = getSentences(getDialog(), "パズルです。").map(
      (sentence) => sentence.textContent,
    );

    expect(description).toBe(
      "札をマークごとにAからKまで右上の組札に積み上げるパズルです。札は下に並ぶ7つの列と左上の山札に配ってあります。",
    );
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
        "9♠から3枚が動く",
        "8♥から2枚が動く",
        "置ける",
        "置けない",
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
        "列のいちばん奥にあるKは空いた列に置けません。",
      ).map((note) => note.tagName);

      expect(headings).toContain("空いた列にはKかKから始まる並びを置けます。");
      expect(notes).toEqual(["P"]);
    });
  });

  describe("操作のタブを開いた場合", () => {
    let operations: HTMLElement;

    beforeEach(() => {
      operations = openTab("操作");
    });

    test("メニューの図に、本番のメニューと同じ順に盤面を戻す・リセット・別の問題を並べ、時間と取り消した手の数がどうなるかを添えること", () => {
      const items = readMenuOperations(operations);

      expect(items).toEqual([
        "盤面を戻す：配ったときの盤面に戻します。時間と取り消した手の数は0に戻りません。",
        "リセット：同じ問題を最初からやり直します。時間と取り消した手の数は0になります。",
        "別の問題：同じレベルのほかの問題に変えます。",
      ]);
    });

    test("待ったの説明で、時間と取り消した手の数がどうなるかを言うこと", () => {
      const [note] = getSentences(operations, "時間は戻りません。").map(
        (sentence) => sentence.textContent,
      );

      expect(note).toBe(
        "時間は戻りません。札を動かした手を取り消すと取り消した手の数が1つ増えます。",
      );
    });

    test("状態の知らせの文で、知らせをプレイ画面と同じ言葉で呼ぶこと", () => {
      const [lead] = getSentences(operations, "と出ます。").map(
        (sentence) => sentence.textContent,
      );

      expect(lead).toContain("盤面の下に「組札へ運べない」と出ます。");
    });

    test("状態の知らせを、プレイ画面と同じ言葉の見出しで載せ、知らせの図を触れる例の面の外に置くこと", () => {
      const heading = within(operations).getByRole("heading", {
        name: "組札へ運べない",
      });
      const section = heading.closest("section") ?? heading.parentElement!;

      const figure = within(section).getByRole("img", {
        name: "盤面の下に出る知らせ",
      });
      const resetButtons = within(section).queryAllByRole("button", {
        name: "例を元に戻す",
      });

      expect(figure).toBeTruthy();
      expect(resetButtons).toEqual([]);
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

    test("満点から引いていくことと、安定性が0点になる取り消した手の数を言い、1手あたりの減点は数えるものの行だけで言うこと", () => {
      const leads = getSentences(scoring, "満点から引いていきます。").map(
        (lead) => lead.textContent,
      );
      const deductions = within(scoring).queryAllByText(/1手 −3点/);

      expect(leads).toEqual([
        "満点から引いていきます。20手取り消すと0点です。",
      ]);
      expect(deductions).toHaveLength(1);
    });

    test("数えるものの文で、括った操作の名前を1つのかたまりで折り返すこと", () => {
      const phrases = ["「待った」で", "「盤面を戻す」で"].map(
        (phrase) => within(scoring).queryAllByText(phrase).length,
      );

      expect(phrases).toEqual([1, 1]);
    });
  });
});
