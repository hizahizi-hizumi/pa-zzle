import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { Make24Board } from "@/games/make-24/ui/board/Make24Board";
import {
  type Make24HowToPlayExample,
  orderExamples,
  pressExample,
  targetExample,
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
      .querySelector("[data-hinted-target]")
      ?.getAttribute("data-hinted-target") ?? null
  );
}

/** 手がかりが消えるまで、示された所を順に押す。 */
function followHints(): string[] {
  const pressed: string[] = [];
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
      "[data-how-to-play-verdict] [aria-hidden=false], [data-how-to-play-verdict-reason]",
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

    test("本番の盤面と同じ読み上げ名のボタンにすること", () => {
      const names = within(screen.getByRole("group"))
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label"));
      cleanup();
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

      const boardNames = within(screen.getByRole("group"))
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label"));

      expect(names).toEqual(boardNames);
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

      expect(caption).toBe("途中・0では割れない");
    });
  });

  test("押した順を逆にした例では、24でない地金が残り、押した手の式を ✕ で添えること", () => {
    renderExample(orderExamples[1]!);
    followHints();

    const caption = readCaption();
    const cardNames = within(screen.getByRole("group"))
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label"));

    expect(caption).toBe("6−30 = −24・24にならない");
    expect(cardNames).toContain("マイナス24、2×3−5×6");
  });

  describe("0で割る例の手がかりどおりに押した場合", () => {
    beforeEach(() => {
      renderExample(zeroExample);
      press("card-0", "operator-3", "card-1");
    });

    test("弾かれた音を鳴らし、選びを残したまま、手がかりを消すこと", () => {
      const sounds = listPlayedSounds();
      const pressed = screen
        .getAllByRole("button", { pressed: true })
        .map((button) => button.getAttribute("aria-label"));
      const hint = readHint();

      expect(sounds).toEqual(["repelled.flac"]);
      expect(pressed).toEqual(["24、3×8", "割る"]);
      expect(hint).toBeNull();
    });

    test("選び直すと、手がかりをまた出すこと", () => {
      press("operator-3");

      const hint = readHint();

      expect(hint).toBe("operator-3");
    });
  });

  test("操作の例では、できた数を選んだまま、続ける記号へ手がかりを移すこと", () => {
    renderExample(pressExample);
    press("card-3", "operator-1", "card-2");

    const pressed = screen
      .getAllByRole("button", { pressed: true })
      .map((button) => button.getAttribute("aria-label"));
    const hint = readHint();

    expect(pressed).toEqual(["10、12−2"]);
    expect(hint).toBe("operator-0");
  });
});
