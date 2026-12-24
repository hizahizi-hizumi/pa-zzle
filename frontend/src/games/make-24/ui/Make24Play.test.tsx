import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import { MemoryRouter } from "react-router";

import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import type { Make24FormulaInput } from "@/games/make-24/play/formula-writing";
import { evaluateMake24Formula } from "@/games/make-24/puzzle/formula-reading";
import { parseMake24FormulaText } from "@/games/make-24/puzzle/formula-text";
import { Make24Play } from "@/games/make-24/ui/Make24Play";

const numbers = [1, 3, 4, 6];
const insertedOpen = {
  id: 1,
  type: "inserted",
  token: { kind: "open" },
} as const;

type PlayingState = {
  /** `|` は入力位置で、無ければ末尾にする。 */
  text: string;
  awaitsClose?: boolean;
  operation?: Make24FormulaOperation | null;
  progress?: ComponentProps<typeof Make24Play>["progress"];
};

const onInput = vi.fn<(input: Make24FormulaInput) => void>();
const onClearAnimationComplete = vi.fn();

function renderPlay({
  text,
  awaitsClose = false,
  operation = null,
  progress = "playing",
}: PlayingState): void {
  const [beforeCaret = ""] = text.split("|");
  const formula = {
    tokens: parseMake24FormulaText(text.replace("|", " "), numbers),
    caret: parseMake24FormulaText(beforeCaret).length,
    awaitsClose,
  };
  render(
    <MemoryRouter>
      <Make24Play
        difficulty="5"
        progress={progress}
        elapsedMs={0}
        result={null}
        recordFeedback={{ kind: "none" }}
        numbers={numbers}
        formula={formula}
        pendingDigits={null}
        evaluation={evaluateMake24Formula(formula)}
        operation={operation}
        onInput={onInput}
        canRestart
        onRestart={vi.fn()}
        onReplay={vi.fn()}
        onClearAnimationComplete={onClearAnimationComplete}
        onStartNewProblem={vi.fn()}
        onOpenGameHome={vi.fn()}
        onBackToAppHome={vi.fn()}
        onOpenHowToPlay={vi.fn()}
        renderSettingsDialog={() => null}
      />
    </MemoryRouter>,
  );
}

/** 「≠」は「=」に線を重ねて描くので、目標の状態から読む。 */
function readPanel() {
  const text = screen.getByRole("region", { name: "式" }).textContent;
  return document.querySelector("[data-formula-target=missed]")
    ? text?.replace("=", "≠")
    : text;
}

/** 直す所の印が付いた字。 */
function readFlaggedText() {
  return Array.from(
    document.querySelectorAll("[data-flawed]"),
    (element) => element.textContent,
  ).join("");
}

function listFormulaButtons(): HTMLElement[] {
  return ["入力位置", "数", "記号"].flatMap((name) =>
    within(screen.getByRole("group", { name })).getAllByRole("button"),
  );
}

beforeEach(() => {
  onInput.mockClear();
  onClearAnimationComplete.mockClear();
});

afterEach(cleanup);

describe("Make24Play", () => {
  test.each([
    [
      "数が残っている間は、値を出さずに「= 24」を示すこと",
      { text: "6÷(1−3" },
      "6÷(1−3=24",
      "",
    ],
    [
      "4つの数がそろうと、足りない閉じかっこを補い、24でなければ値を添えること",
      { text: "6−(1−3÷4" },
      "6−(1−3÷4)4分の23234≠24",
      "",
    ],
    [
      "4つの数がそろっても式として読めなければ、直す所にだけ印を付けること",
      { text: "(6)|÷1)−3÷4" },
      "(6)÷1)−3÷4=24",
      ")",
    ],
    [
      "0で割る式では、値を出さず、0になる割る数に印を付けること",
      { text: "6÷(4−3−1" },
      "6÷(4−3−1)≠24",
      "(4−3−1)",
    ],
    [
      "閉じかっこを入れるのを待つ間は、その「(」に印を付けること",
      { text: "6−1÷(|4−3", awaitsClose: true },
      "6−1÷(4−3=24",
      "(",
    ],
    [
      "24になった式では、補ったかっこを含めて「= 24」のまま示すこと",
      { text: "6÷(1−3÷4", progress: "clearing" },
      "6÷(1−3÷4)=24",
      "",
    ],
  ] as const satisfies readonly (readonly [
    string,
    PlayingState,
    string,
    string,
  ])[])("%s", (_, state, panel, flagged) => {
    renderPlay(state);

    const shown = [readPanel(), readFlaggedText()];

    expect(shown).toEqual([panel, flagged]);
  });

  describe("書きかけの式がある場合", () => {
    beforeEach(() => {
      renderPlay({ text: "6÷|(" });
    });

    test("式に入れた数のボタンだけを使えなくすること", () => {
      const unavailable = within(screen.getByRole("group", { name: "数" }))
        .getAllByRole("button")
        .filter((button) => button.getAttribute("aria-disabled") === "true")
        .map((button) => button.textContent);

      expect(unavailable).toEqual(["6"]);
    });

    test("式の欄の名前で、式と入力位置が分かること", () => {
      const name = screen
        .getByRole("img", { name: /入力位置/ })
        .getAttribute("aria-label");

      expect(name).toBe(
        "6 割る 開きかっこ、入力位置は割ると開きかっこの間。目標は24",
      );
    });

    test.each([
      [
        "数のボタン",
        "3",
        {
          type: "insert",
          token: { kind: "number", cardIndex: 1, value: 3 },
        },
      ],
      [
        "記号のボタン",
        "引く",
        { type: "insert", token: { kind: "operator", operator: "subtract" } },
      ],
      ["消すボタン", "1つ消す", { type: "delete" }],
      [
        "読み上げの、入力位置を動かすボタン",
        "入力位置を左へ",
        { type: "move-caret", caret: 1 },
      ],
    ])("%s を押すと、その入力を渡すこと", (_, name, input) => {
      fireEvent.click(screen.getByRole("button", { name }));

      expect(onInput.mock.calls).toEqual([[input]]);
    });

    test("キーを打つと、その入力を渡すこと", () => {
      fireEvent.keyDown(document.body, { key: "ArrowRight" });

      expect(onInput.mock.calls).toEqual([[{ type: "move-caret", caret: 3 }]]);
    });
  });

  const announcementCases = [
    [
      "数を入れた",
      { text: "6" },
      { type: "inserted", token: { kind: "number", cardIndex: 3, value: 6 } },
      "6を入れた",
    ],
    [
      "記号を替えた",
      { text: "6−" },
      {
        type: "replaced",
        token: { kind: "operator", operator: "subtract" },
      },
      "引くに替えた",
    ],
    [
      "字を消した",
      { text: "6" },
      { type: "deleted", token: { kind: "operator", operator: "divide" } },
      "割るを消した",
    ],
    [
      "つながらない字を断った",
      { text: "" },
      { type: "refused" },
      "ここには入れられない",
    ],
    [
      "24以外の式を書き上げた",
      { text: "6−(1−3÷4" },
      { type: "inserted", token: { kind: "number", cardIndex: 2, value: 4 } },
      "4を入れた。24ではない。答えは4分の23",
    ],
    [
      "0で割る式を書き上げた",
      { text: "6÷(4−3−1" },
      { type: "inserted", token: { kind: "number", cardIndex: 0, value: 1 } },
      "1を入れた。0で割っているので、答えが出ない",
    ],
    [
      "使い切った式に「(」を足した",
      { text: "6−1÷(|4−3", awaitsClose: true },
      insertedOpen,
      "開きかっこを入れた。閉じかっこを入れると、答え合わせをする",
    ],
    [
      "24の式を書き上げた",
      { text: "6÷(1−3÷4", progress: "clearing" },
      { type: "inserted", token: { kind: "number", cardIndex: 2, value: 4 } },
      "24になった",
    ],
  ] as const;

  test.each(announcementCases)(
    "%s と、読み上げで知らせること",
    (_, state, operation, expected) => {
      renderPlay({ ...state, operation: { id: 1, ...operation } });

      const announced = screen.getByRole("status").textContent;

      expect(announced).toBe(expected);
    },
  );

  describe("クリアの間の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      renderPlay({ text: "6÷(1−3÷4", progress: "clearing" });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("どのボタンと式の欄を押しても、入力を渡さないこと", () => {
      const buttons = listFormulaButtons();
      for (const button of buttons) {
        fireEvent.click(button);
      }
      fireEvent.pointerDown(screen.getByRole("region", { name: "式" }), {
        isPrimary: true,
        button: 0,
      });

      const enabled = buttons.filter(
        (button) => button.getAttribute("aria-disabled") !== "true",
      );

      expect(enabled).toEqual([]);
      expect(onInput).not.toHaveBeenCalled();
    });

    test("できた式を見せる間を置いて、結果へ進むこと", () => {
      act(() => vi.runAllTimers());

      expect(onClearAnimationComplete).toHaveBeenCalledOnce();
    });
  });
});
