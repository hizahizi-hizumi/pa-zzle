import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { parseMake24FormulaText } from "@/games/make-24/puzzle/formula-text";
import { FormulaKeypad } from "@/games/make-24/ui/board/FormulaKeypad";
import {
  awaitingCloseExample,
  closeExample,
  flawedExample,
  type Make24HowToPlayExample,
  orderExample,
  parenthesesExample,
  replaceExample,
  targetExample,
  writeExample,
  zeroExample,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";
import { TouchableExample } from "@/games/make-24/ui/Make24HowToPlayDialog/TouchableExample";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  playSound: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(playSound).mockClear();
});

afterEach(cleanup);

function renderExample(example: Make24HowToPlayExample): void {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableExample example={example} />
    </HowToPlayExamplePanel>,
  );
}

/** 例の式を、`text` まで書いた状態にする。`|` は入力位置で、無ければ末尾にする。 */
function startFrom(
  example: Make24HowToPlayExample,
  text: string,
  awaitsClose = false,
): Make24HowToPlayExample {
  const [beforeCaret = ""] = text.split("|");
  return {
    ...example,
    formula: {
      tokens: parseMake24FormulaText(text.replace("|", " "), example.numbers),
      caret: parseMake24FormulaText(beforeCaret).length,
      awaitsClose,
    },
  };
}

function press(name: string): void {
  fireEvent.click(screen.getByRole("button", { name }));
}

function pressExampleKey(key: string): void {
  fireEvent.keyDown(screen.getByRole("button", { name: "足す" }), { key });
}

function readFormula(): string {
  return Array.from(
    document.querySelectorAll("[data-written-token]"),
    (token) => token.textContent,
  ).join("");
}

function readHinted(): string | null {
  return (
    document
      .querySelector("[data-how-to-play-press-hint]")
      ?.closest("button")
      ?.getAttribute("aria-label") ?? null
  );
}

/** 縦の線を動かす手がかりが付いた所の、右隣の字。 */
function readHintedCaret(): string | null {
  return (
    document
      .querySelector("[data-formula-caret-cue] [data-how-to-play-press-hint]")
      ?.closest("[data-written-token]")?.textContent ?? null
  );
}

function readFlaggedText(): string {
  return Array.from(
    document.querySelectorAll("[data-flawed]"),
    (element) => element.textContent,
  ).join("");
}

function isCaretBlinking(): boolean {
  return document.querySelector("[data-formula-caret].animate-pulse") !== null;
}

function readCaption(): string {
  return Array.from(
    document.querySelectorAll(
      "[data-how-to-play-caption-layer][aria-hidden=false], [data-how-to-play-verdict-reason]",
    ),
    (element) => element.textContent,
  ).join("");
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  });
}

describe("TouchableExample", () => {
  describe("本番のボタンと見比べる場合", () => {
    let expected: (string | null)[];

    function listNames(element: HTMLElement): (string | null)[] {
      return within(element)
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label"));
    }

    beforeEach(() => {
      const { container } = render(
        <FormulaKeypad
          numbers={targetExample.numbers}
          formula={targetExample.formula}
          pendingDigits={null}
          operation={null}
          cleared={false}
          interactionDisabled={false}
          onInput={vi.fn()}
        />,
      );
      expected = listNames(container);
      cleanup();
      renderExample(targetExample);
    });

    test("同じ読み上げ名のボタンを同じ順に並べること", () => {
      const names = listNames(
        screen.getByRole("group", { name: targetExample.label }),
      );

      expect(names).toEqual(expected);
    });
  });

  describe("4つの数を全部使う例の場合", () => {
    beforeEach(() => {
      renderExample(targetExample);
    });

    test("最初は、残った数の数を添え、次に押す記号へ手がかりを付け、元に戻すを出さないこと", () => {
      const caption = readCaption();
      const hinted = readHinted();
      const resetDisabled = getResetButton().disabled;

      expect(caption).toBe("途中・まだ数が2つ残っている");
      expect(hinted).toBe("足す");
      expect(resetDisabled).toBe(true);
    });
  });

  describe("最後の数を残した例の場合", () => {
    beforeEach(() => {
      renderExample(startFrom(targetExample, "3×8+1−"));
    });

    test("24を作ると、手がかりを消し、クリア音を鳴らさないこと", () => {
      fireEvent.click(screen.getAllByRole("button", { name: "1" })[1]!);

      const formula = readFormula();
      const caption = readCaption();
      const hinted = readHinted();

      expect(formula).toBe("3×8+1−1");
      expect(caption).toBe("24ができた");
      expect(hinted).toBeNull();
      expect(playSound).not.toHaveBeenCalled();
    });
  });

  describe("例を触った後の場合", () => {
    beforeEach(() => {
      renderExample(targetExample);
      press("掛ける");
    });

    test("元に戻すと、最初の式・言葉・手がかりに戻ること", () => {
      fireEvent.click(getResetButton());

      const formula = readFormula();
      const hinted = readHinted();
      const resetDisabled = getResetButton().disabled;

      expect(formula).toBe("3×8");
      expect(hinted).toBe("足す");
      expect(resetDisabled).toBe(true);
    });
  });

  test.each([
    ["記号が足りない所", flawedExample, "13", ""],
    ["24でない式", parenthesesExample, "", "24ではない・5+4 = 9"],
    ["0になる割る数", zeroExample, "(5−5)", "答えが出ない・0で割っている"],
    ["閉じるのを待つ「(」", awaitingCloseExample, "(", ""],
  ])(
    "%s のある例は、最初に直す所の印と判定を出すこと",
    (_, example, expectedFlagged, expectedCaption) => {
      renderExample(example);

      const flagged = readFlaggedText();
      const caption = readCaption();

      expect(flagged).toBe(expectedFlagged);
      expect(caption).toBe(expectedCaption);
    },
  );

  test.each([
    ["足りない記号を入れる", flawedExample, "+", "", ""],
    [
      "かっこを開く",
      startFrom(parenthesesExample, "|5+5÷5×4"),
      "(",
      "(",
      "途中・かっこを閉じる所がまだ",
    ],
    [
      "開いたかっこを閉じる",
      startFrom(parenthesesExample, "(5+5÷5|×4", true),
      ")",
      "",
      "24ができた・6×4 = 24",
    ],
    [
      "0で割る記号を替える",
      startFrom(zeroExample, "3×8÷|(5−5)"),
      "+",
      "",
      "24ができた・24+0 = 24",
    ],
  ])(
    "%s と、印と判定を今の式から出し直すこと",
    (_, example, key, expectedFlagged, expectedCaption) => {
      renderExample(example);
      pressExampleKey(key);

      const flagged = readFlaggedText();
      const caption = readCaption();

      expect(flagged).toBe(expectedFlagged);
      expect(caption).toBe(expectedCaption);
    },
  );

  describe("最後の閉じかっこが入る例の場合", () => {
    beforeEach(() => {
      renderExample(closeExample);
    });

    test("4つ目の数を入れると、閉じかっこの入った式の答えを見せること", () => {
      fireEvent.click(screen.getAllByRole("button", { name: "5" }).at(-1)!);

      const panel = screen.getByRole("region", { name: "式" }).textContent;

      expect(panel).toBe("4×(5+5−5)2020=24");
    });
  });

  describe("縦の線を動かす例の場合", () => {
    beforeEach(() => {
      renderExample(replaceExample);
    });

    test("動かす所に手がかりを付け、触るまでは縦の線を点滅させないこと", () => {
      const hintedCaret = readHintedCaret();
      const blinking = isCaretBlinking();

      expect(hintedCaret).toBe("2");
      expect(blinking).toBe(false);
    });
  });

  describe("替える記号の1つ手前まで縦の線を動かした場合", () => {
    beforeEach(() => {
      renderExample(startFrom(replaceExample, "5×6+2|×3"));
    });

    test("記号の隣へ動かすと、手がかりを押す記号へ移し、縦の線を点滅させること", () => {
      pressExampleKey("ArrowLeft");

      const hinted = readHinted();
      const blinking = isCaretBlinking();

      expect(hinted).toBe("引く");
      expect(blinking).toBe(true);
    });
  });

  describe("入れられない所で押した場合", () => {
    beforeEach(() => {
      renderExample(orderExample);
      press("かっこを開く");
    });

    test("式を変えず、本番と同じ音を鳴らし、手がかりを消すこと", () => {
      const formula = readFormula();
      const hinted = readHinted();
      const sounds = vi
        .mocked(playSound)
        .mock.calls.map(([sound]) => JSON.stringify(sound));

      expect(formula).toBe("3×8+1");
      expect(hinted).toBeNull();
      expect(sounds).toEqual([expect.stringContaining("repelled.flac")]);
    });
  });

  describe("弾かれた後の場合", () => {
    beforeEach(() => {
      renderExample(startFrom(orderExample, "3×8+|1"));
      press("かっこを閉じる");
    });

    test("縦の線を動かすと、手がかりをまた出すこと", () => {
      pressExampleKey("ArrowRight");

      const hinted = readHinted();

      expect(hinted).toBe("引く");
    });
  });

  describe("24ができた後の場合", () => {
    beforeEach(() => {
      renderExample(startFrom(flawedExample, "8×12÷(1+3)"));
    });

    test("続けて押しても、式を変えないこと", () => {
      press("1つ消す");

      const formula = readFormula();

      expect(formula).toBe("8×12÷(1+3)");
    });
  });

  describe("例にフォーカスがある場合", () => {
    beforeEach(() => {
      renderExample(writeExample);
    });

    test("本番と同じキーで書けること", () => {
      pressExampleKey("/");

      const formula = readFormula();

      expect(formula).toBe("12+8÷");
    });
  });

  describe("式の欄を押した後の場合", () => {
    beforeEach(() => {
      renderExample(writeExample);
    });

    test("フォーカスの移る例の面でも、キーで書けること", () => {
      const field = screen.getByRole("region", { name: "式" });
      const focusTarget = field.closest<HTMLElement>("[tabindex]")!;
      fireEvent.keyDown(focusTarget, { key: "/" });

      const formula = readFormula();

      expect(formula).toBe("12+8÷");
    });
  });

  describe("式に指を触れた場合", () => {
    const touch = { pointerType: "touch", isPrimary: true, button: 0 };

    beforeEach(() => {
      renderExample(writeExample);
    });

    test("スクロールの始まりかもしれないので、触れただけでは入力位置を動かさないこと", () => {
      fireEvent.pointerDown(screen.getByRole("region", { name: "式" }), touch);

      const resetDisabled = getResetButton().disabled;

      expect(resetDisabled).toBe(true);
    });

    test("離すと、押した所へ入力位置を動かすこと", () => {
      const field = screen.getByRole("region", { name: "式" });
      fireEvent.pointerDown(field, touch);
      fireEvent.pointerUp(field, touch);

      const resetDisabled = getResetButton().disabled;

      expect(resetDisabled).toBe(false);
    });
  });
});
