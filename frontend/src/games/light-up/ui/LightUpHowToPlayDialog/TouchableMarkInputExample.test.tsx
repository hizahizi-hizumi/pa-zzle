import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { TouchableMarkInputExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/TouchableMarkInputExample";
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
    name: "置かない印を付ける",
  });
}

/** 0 の下の床。 */
function getHintedFloor(): HTMLElement {
  return screen.getByRole("button", { name: /^3行2列/ });
}

describe("TouchableMarkInputExample", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableMarkInputExample />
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
      const toggleHint = getToggle().querySelector(
        "[data-how-to-play-press-hint]",
      );
      const floorHint = getHintedFloor().querySelector(
        "[data-how-to-play-press-hint]",
      );
      const resetDisabled = getResetButton().disabled;

      expect(toggleHint).toBeNull();
      expect(floorHint).not.toBeNull();
      expect(resetDisabled).toBe(false);
    });

    test("押すと、本番の置かない印の音を鳴らして印を付け、手がかりを消すこと", () => {
      fireEvent.click(getHintedFloor());

      const name = getHintedFloor().getAttribute("aria-label");
      const hints = countHints();
      const sounds = vi
        .mocked(playSound)
        .mock.calls.map(
          ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
        );

      expect(name).toContain("置かない印");
      expect(hints).toBe(0);
      expect(sounds).toEqual(["mark-placed"]);
    });

    test("元に戻すと、切り替えもオフに戻ること", () => {
      fireEvent.click(getResetButton());

      const pressed = getToggle().getAttribute("aria-pressed");

      expect(pressed).toBe("false");
    });
  });
});
