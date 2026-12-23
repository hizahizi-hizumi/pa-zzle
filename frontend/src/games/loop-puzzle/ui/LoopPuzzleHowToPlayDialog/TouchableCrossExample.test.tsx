import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { TouchableCrossExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/TouchableCrossExample";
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

function readClueState(): string | null | undefined {
  return document
    .querySelector("[data-clue-state]")
    ?.getAttribute("data-clue-state");
}

function countHints(): number {
  return document.querySelectorAll("[data-how-to-play-press-hint]").length;
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: /元に戻す/ });
}

/** 0 の下の柵を押す。 */
function pressHintedEdge() {
  const dot = screen.getByRole("button", { name: /^2行1列の杭/ });
  fireEvent.focus(dot);
  fireEvent.keyDown(dot, { key: "ArrowRight", shiftKey: true });
}

describe("TouchableCrossExample", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableCrossExample />
      </HowToPlayExamplePanel>,
    );
  });

  test("柵が1つある0を、変える所の手がかりと一緒に見せること", () => {
    const clueState = readClueState();
    const hints = countHints();

    expect(clueState).toBe("over");
    expect(hints).toBe(1);
    expect(getResetButton().disabled).toBe(true);
  });

  test("柵を×に変えると、本番の×の音を鳴らし、0を合った数字にして手がかりを消すこと", () => {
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

  test("元に戻すと、柵と手がかりが戻ること", () => {
    pressHintedEdge();
    fireEvent.click(getResetButton());

    const clueState = readClueState();
    const hints = countHints();

    expect(clueState).toBe("over");
    expect(hints).toBe(1);
  });
});
