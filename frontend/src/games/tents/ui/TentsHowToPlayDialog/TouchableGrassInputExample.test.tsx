import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { TouchableGrassInputExample } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableGrassInputExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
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
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "張らない印を付ける",
  });
}

function getCell(): HTMLElement {
  return screen.getByRole("button", { name: /^1行1列/ });
}

describe("TouchableGrassInputExample", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableGrassInputExample />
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

    test("空き地を押すと、本番の張らない印の音を鳴らして印を付け、手がかりを消すこと", () => {
      fireEvent.click(getCell());

      const name = getCell().getAttribute("aria-label");
      const hints = countHints();
      const sounds = vi
        .mocked(playSound)
        .mock.calls.map(
          ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
        );

      expect(name).toBe("1行1列 張らない印");
      expect(hints).toBe(0);
      expect(sounds).toEqual(["grass-grown"]);
    });

    test("元に戻すと、切り替えもオフに戻ること", () => {
      fireEvent.click(getResetButton());

      const pressed = getToggle().getAttribute("aria-pressed");

      expect(pressed).toBe("false");
    });
  });
});
