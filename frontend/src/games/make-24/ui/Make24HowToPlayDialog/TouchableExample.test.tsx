import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  createHowToPlayExampleSelections,
  HowToPlayExampleSelectionsContext,
} from "@/components/how-to-play-example-selection";
import { Make24Board } from "@/games/make-24/ui/board/Make24Board";
import {
  chainExample,
  type Make24HowToPlayExample,
  orderExamples,
  pressExample,
  reselectExample,
  stuckExample,
  targetExample,
  valueExamples,
  zeroExample,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";
import { TouchableExample } from "@/games/make-24/ui/Make24HowToPlayDialog/TouchableExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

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

function getTarget(name: string): HTMLElement {
  return document.querySelector<HTMLElement>(`[data-key-target="${name}"]`)!;
}

function press(...names: readonly string[]): void {
  for (const name of names) {
    fireEvent.click(getTarget(name));
  }
}

function readHint(): string | null {
  return (
    document
      .querySelector("[data-overlaid-target]")
      ?.getAttribute("data-overlaid-target") ?? null
  );
}

function getUndoButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: "待った" });
}

function listCardNames(): (string | null)[] {
  return Array.from(
    document.querySelectorAll("[data-key-target^=card]"),
    (card) => card.getAttribute("aria-label"),
  );
}

function isUndoHinted(): boolean {
  return (
    document.querySelector(
      "[data-only-way-forward] ~ [data-how-to-play-press-hint]",
    ) !== null
  );
}

function hasColdIngot(): boolean {
  return document.body.innerHTML.includes("(--workshop-cold-top)");
}

/** 手がかりが消えるまで、示された所を順に押す。 */
function followHints(): string[] {
  const pressed: string[] = [];
  if (isUndoHinted()) {
    pressed.push("undo");
    fireEvent.click(getUndoButton());
  }
  for (let hint = readHint(); hint !== null; hint = readHint()) {
    pressed.push(hint);
    press(hint);
    if (pressed.length > 20) {
      break;
    }
  }
  return pressed;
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

function listPlayedSounds(): string[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) =>
        (sound as SoundEffect & { url: string }).url.split("/").at(-1) ?? "",
    );
}

describe("TouchableExample", () => {
  describe("本番の盤面と見比べる場合", () => {
    let boardNames: (string | null)[];

    function listButtonNames() {
      return within(screen.getByRole("group"))
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label"));
    }

    beforeEach(() => {
      render(
        <Make24Board
          cards={targetExample.cards}
          selection={null}
          operation={null}
          completed={false}
          interactionDisabled={false}
          onPressCard={vi.fn()}
          onPressOperator={vi.fn()}
        />,
      );
      boardNames = listButtonNames();
      cleanup();
      renderExample(targetExample);
    });

    test("本番の盤面と同じ読み上げ名のボタンにすること", () => {
      const names = listButtonNames();

      expect(names).toEqual(boardNames);
    });
  });

  describe("全部の数を使う例の場合", () => {
    beforeEach(() => {
      renderExample(targetExample);
    });

    test("最初は、残った数の数を添え、1つ目に押す数へ手がかりを付け、元に戻すを出さないこと", () => {
      const caption = readCaption();
      const hint = readHint();
      const resetDisabled = getResetButton().disabled;

      expect(caption).toBe("途中・まだ数が3つ残っている");
      expect(hint).toBe("card-0");
      expect(resetDisabled).toBe(true);
    });

    test("手がかりどおりに押し終えると、24ができ、手がかりを消すこと", () => {
      const pressed = followHints();

      const caption = readCaption();
      const goldBar = document.querySelector("[data-gold-bar]");

      expect(pressed).toEqual([
        "card-0",
        "operator-1",
        "card-1",
        "operator-0",
        "card-3",
      ]);
      expect(caption).toBe("24ができた");
      expect(goldBar).not.toBeNull();
    });

    test("24ができても、合わせた音だけを鳴らし、クリア音は鳴らさないこと", () => {
      followHints();

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["combined.flac", "combined.flac"]);
    });

    test("数と記号を選んだだけでは、元に戻すを出さないこと", () => {
      press("card-0", "operator-1");

      const resetDisabled = getResetButton().disabled;

      expect(resetDisabled).toBe(true);
    });

    test("元に戻すと、最初の盤面・言葉・手がかりに戻ること", () => {
      followHints();
      fireEvent.click(getResetButton());

      const caption = readCaption();
      const hint = readHint();
      const resetDisabled = getResetButton().disabled;

      expect(caption).toBe("途中・まだ数が3つ残っている");
      expect(hint).toBe("card-0");
      expect(resetDisabled).toBe(true);
    });

    test("途中でできた0で割ると、そのわけを添えること", () => {
      press("card-0", "operator-1", "card-1", "card-3", "operator-3", "card-1");

      const caption = readCaption();

      expect(caption).toBe("途中・0では割れず元のまま");
    });
  });

  describe("Escape を受ける遊び方の層の中の例の場合", () => {
    let selections: ReturnType<typeof createHowToPlayExampleSelections>;

    beforeEach(() => {
      selections = createHowToPlayExampleSelections();
      render(
        <HowToPlayExampleSelectionsContext value={selections}>
          <TouchableExample example={reselectExample} />
        </HowToPlayExampleSelectionsContext>,
      );
    });

    test("例が最初から選んでおいた数は、解く選びとして知らせないこと", () => {
      const cancelled = selections.cancelAll();

      expect(cancelled).toBe(false);
    });

    test("選んだ数を、遊び方の層から解けるようにすること", () => {
      press("card-0");
      let cancelled = false;
      act(() => {
        cancelled = selections.cancelAll();
      });

      const pressed = screen.queryAllByRole("button", { pressed: true });

      expect(cancelled).toBe(true);
      expect(pressed).toEqual([]);
    });
  });

  describe("押した順を逆にした例の場合", () => {
    beforeEach(() => {
      renderExample(orderExamples[1]!);
    });

    test("最初は、沈んだ色の札を見せないこと", () => {
      const cold = hasColdIngot();

      expect(cold).toBe(false);
    });

    test("手がかりどおりに押すと、本番と同じ沈んだ色の1つが残り、押した手の式を添えること", () => {
      followHints();

      const caption = readCaption();
      const cold = hasColdIngot();
      const cardNames = within(screen.getByRole("group"))
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label"));

      expect(caption).toBe("6−30 = −24");
      expect(cardNames).toContain("マイナス24、2×3−5×6");
      expect(cold).toBe(true);
    });
  });

  describe.each([
    {
      name: "マイナスの例",
      example: valueExamples[0]!,
      caption: "−1+25 = 24",
    },
    {
      name: "分数の例",
      example: valueExamples[1]!,
      caption: "1/2×48 = 24",
    },
    { name: "1手の例", example: pressExample, caption: "" },
    { name: "計算を続ける例", example: chainExample, caption: "" },
    { name: "選び直す例", example: reselectExample, caption: "" },
    { name: "24でない1つが残った例", example: stuckExample, caption: "" },
  ])("$name の場合", ({ example, caption }) => {
    beforeEach(() => {
      renderExample(example);
    });

    test("手がかりどおりに押し終えると24ができ、元に戻すを出すこと", () => {
      followHints();

      const shownCaption = readCaption();
      const goldBar = document.querySelector("[data-gold-bar]");
      const resetDisabled = getResetButton().disabled;

      expect(shownCaption).toBe(caption);
      expect(goldBar).not.toBeNull();
      expect(resetDisabled).toBe(false);
    });
  });

  describe("24でない1つが残った例の場合", () => {
    beforeEach(() => {
      renderExample(stuckExample);
    });

    test("最初は、沈んだ色の1つと光った待ったを見せ、待ったへ手がかりを付けること", () => {
      const cold = hasColdIngot();
      const hinted = isUndoHinted();
      const cardHint = readHint();

      expect(cold).toBe(true);
      expect(hinted).toBe(true);
      expect(cardHint).toBeNull();
    });

    test("待ったを押すと、1つ目の数が選ばれた1手前に戻り、続ける記号へ手がかりを移すこと", () => {
      fireEvent.click(getUndoButton());

      const pressed = screen
        .getAllByRole("button", { pressed: true })
        .map((button) => button.getAttribute("aria-label"));
      const hint = readHint();
      const hinted = isUndoHinted();
      const undoDisabled = getUndoButton().disabled;

      expect(pressed).toEqual(["30、5×6"]);
      expect(hint).toBe("operator-1");
      expect(hinted).toBe(false);
      expect(undoDisabled).toBe(false);
    });

    test("待ったを続けて押すと、最初の4つの数まで戻り、そこで待ったが押せなくなること", () => {
      const undoneNames = [1, 2, 3].map(() => {
        fireEvent.click(getUndoButton());
        return listCardNames();
      });

      const undoDisabled = getUndoButton().disabled;

      expect(undoneNames).toEqual([
        ["6、2×3", "30、5×6"],
        ["2", "3", "30、5×6"],
        ["2", "3", "5", "6"],
      ]);
      expect(undoDisabled).toBe(true);
    });

    test("最初の4つの数まで戻しても、手がかりどおりに押すと24ができること", () => {
      for (let count = 0; count < 3; count += 1) {
        fireEvent.click(getUndoButton());
      }
      followHints();

      const goldBar = document.querySelector("[data-gold-bar]");

      expect(goldBar).not.toBeNull();
    });

    test("盤面にフォーカスがあるとき、Backspace で待ったを押すこと", () => {
      fireEvent.keyDown(getTarget("card-1"), { key: "Backspace" });

      const names = listCardNames();

      expect(names).toEqual(["6、2×3", "30、5×6"]);
    });

    test("戻した後にまた24でない1つを残すと、待ったへ手がかりを付け直すこと", () => {
      fireEvent.click(getUndoButton());
      press("operator-0", "card-1");

      const hinted = isUndoHinted();

      expect(hinted).toBe(true);
    });
  });

  describe("0で割る例の場合", () => {
    beforeEach(() => {
      renderExample(zeroExample);
    });

    test("最初は、手がかりの手の式と、できないわけを添えること", () => {
      const caption = readCaption();

      expect(caption).toBe("8÷0・0では割れない");
    });

    test("手がかりと違う数を0で割っても、試した手の式とわけを添えること", () => {
      press("card-0", "operator-3", "card-2");

      const caption = readCaption();

      expect(caption).toBe("3÷0・0では割れず元のまま");
    });

    describe("手がかりどおりに押した場合", () => {
      beforeEach(() => {
        press("card-3", "operator-3", "card-2");
      });

      test("弾かれた音を鳴らし、選びを残したまま、手がかりを消すこと", () => {
        const sounds = listPlayedSounds();
        const pressed = screen
          .getAllByRole("button", { pressed: true })
          .map((button) => button.getAttribute("aria-label"));
        const hint = readHint();

        expect(sounds).toEqual(["repelled.flac"]);
        expect(pressed).toEqual(["8", "割る"]);
        expect(hint).toBeNull();
      });

      test("弾かれたことが分かるよう、盤面が元のままだと添えること", () => {
        const caption = readCaption();

        expect(caption).toBe("8÷0・0では割れず元のまま");
      });

      test("選び直すと、手がかりをまた出すこと", () => {
        press("operator-3");

        const hint = readHint();

        expect(hint).toBe("operator-3");
      });
    });

    describe("0を掛ける計算をした後の場合", () => {
      beforeEach(() => {
        press("card-3", "operator-2", "card-2");
      });

      test("できた式を添えること", () => {
        const caption = readCaption();

        expect(caption).toBe("8×0 = 0");
      });

      test("0で割ると、できた式を残さず弾かれた手の式に替えること", () => {
        press("card-0", "operator-3", "card-2");

        const caption = readCaption();

        expect(caption).toBe("3÷0・0では割れず元のまま");
      });
    });
  });

  describe("計算を続ける例の場合", () => {
    beforeEach(() => {
      renderExample(chainExample);
    });

    test("できた数が選ばれた姿から始め、次の記号へ手がかりを付けること", () => {
      const pressed = screen
        .getAllByRole("button", { pressed: true })
        .map((button) => button.getAttribute("aria-label"));
      const hint = readHint();
      const resetDisabled = getResetButton().disabled;

      expect(pressed).toEqual(["10、6+4"]);
      expect(hint).toBe("operator-1");
      expect(resetDisabled).toBe(true);
    });
  });

  describe("選び直す例の場合", () => {
    beforeEach(() => {
      renderExample(reselectExample);
    });

    test("最初は、選ばれている数と別の数へ手がかりを付けること", () => {
      const hint = readHint();

      expect(hint).toBe("card-0");
    });

    test("別の数を押すと、選んだ数が替わること", () => {
      press("card-0");

      const pressed = screen
        .getAllByRole("button", { pressed: true })
        .map((button) => button.getAttribute("aria-label"));

      expect(pressed).toEqual(["30、5×6"]);
    });
  });
});
