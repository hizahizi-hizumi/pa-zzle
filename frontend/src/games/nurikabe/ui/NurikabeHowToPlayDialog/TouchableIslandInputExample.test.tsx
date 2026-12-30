import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { TouchableIslandInputExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/TouchableIslandInputExample";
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

function getToggle(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "庭の印を付ける",
  });
}

function getToggleHint(): Element | null {
  return getToggle().querySelector("[data-how-to-play-press-hint]");
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: /元に戻す/ });
}

function getSecondCell(): HTMLElement {
  return within(screen.getByRole("group", { name: /^ぬりかべ盤面/ })).getByRole(
    "button",
    { name: /^1行2列/ },
  );
}

describe("TouchableIslandInputExample", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableIslandInputExample />
      </HowToPlayExamplePanel>,
    );
  });

  test("オフの切り替えだけに、押す所の手がかりを付けて見せること", () => {
    const pressed = getToggle().getAttribute("aria-pressed");

    expect(pressed).toBe("false");
    expect(getToggleHint()).not.toBeNull();
    expect(countHints()).toBe(1);
    expect(getResetButton().disabled).toBe(true);
  });

  describe("切り替えをオンにした場合", () => {
    beforeEach(() => {
      fireEvent.click(getToggle());
    });

    test("手がかりを盤面へ移し、元に戻せるようにすること", () => {
      const toggleHint = getToggleHint();

      expect(toggleHint).toBeNull();
      expect(countHints()).toBe(1);
      expect(getResetButton().disabled).toBe(false);
    });

    test("マスを押すと、本番の印の音を鳴らして庭の印を付け、手がかりを消すこと", () => {
      fireEvent.click(getSecondCell(), { detail: 0 });

      const sounds = vi
        .mocked(playSound)
        .mock.calls.map(
          ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
        );

      expect(getSecondCell().getAttribute("aria-label")).toBe(
        "1行2列 庭の印 囲んだ庭",
      );
      expect(countHints()).toBe(0);
      expect(sounds).toEqual(["island-marked"]);
    });

    test("元に戻すと、切り替えもオフに戻ること", () => {
      fireEvent.click(getResetButton());

      const pressed = getToggle().getAttribute("aria-pressed");

      expect(pressed).toBe("false");
    });
  });
});
