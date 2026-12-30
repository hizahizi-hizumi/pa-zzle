import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { TouchableCrossInputExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/TouchableCrossInputExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

function countHints(): number {
  return document.querySelectorAll("[data-how-to-play-press-hint]").length;
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: /元に戻す/ });
}

function getToggle(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: "×を付ける" });
}

/** 0 の下の辺を押す。 */
function pressHintedEdge() {
  const dot = screen.getByRole("button", { name: /^2行1列の点/ });
  fireEvent.focus(dot);
  fireEvent.keyDown(dot, { key: "ArrowRight", shiftKey: true });
}

function readClueState(): string | null | undefined {
  return document
    .querySelector("[data-clue-state]")
    ?.getAttribute("data-clue-state");
}

describe("TouchableCrossInputExample", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableCrossInputExample />
      </HowToPlayExamplePanel>,
    );
  });

  test("オフの切り替えに、押す所の手がかりを付けて見せること", () => {
    const pressed = getToggle().getAttribute("aria-pressed");
    const hint = getToggle().querySelector("[data-how-to-play-press-hint]");
    const resetDisabled = getResetButton().disabled;

    expect(pressed).toBe("false");
    expect(hint).not.toBeNull();
    expect(resetDisabled).toBe(true);
  });

  describe("切り替えをオンにした場合", () => {
    beforeEach(() => {
      fireEvent.click(getToggle());
    });

    test("手がかりを盤面へ移し、元に戻せるようにすること", () => {
      const hint = getToggle().querySelector("[data-how-to-play-press-hint]");
      const hints = countHints();
      const resetDisabled = getResetButton().disabled;

      expect(hint).toBeNull();
      expect(hints).toBe(1);
      expect(resetDisabled).toBe(false);
    });

    test("押すと、本番の×の音を鳴らして×を付け、0を合った数字にして手がかりを消すこと", () => {
      pressHintedEdge();

      const clueState = readClueState();
      const hints = countHints();
      const sounds = vi
        .mocked(playSound)
        .mock.calls.map(
          ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
        );

      expect(clueState).toBe("settled");
      expect(hints).toBe(0);
      expect(sounds).toEqual(["cross-marked"]);
    });

    test("元に戻すと、切り替えもオフに戻ること", () => {
      fireEvent.click(getResetButton());

      const pressed = getToggle().getAttribute("aria-pressed");

      expect(pressed).toBe("false");
    });
  });
});
