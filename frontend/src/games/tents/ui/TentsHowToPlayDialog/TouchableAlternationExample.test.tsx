import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  primaryAlternationFigure,
  secondaryAlternationFigure,
  type TentsAlternationFigure,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { TouchableAlternationExample } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableAlternationExample";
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

function renderExample(figure: TentsAlternationFigure): void {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableAlternationExample figure={figure} />
    </HowToPlayExamplePanel>,
  );
}

function getCell(): HTMLElement {
  return screen.getByRole("button", { name: /^1行1列/ });
}

function readOrder(): string | null {
  return screen
    .getByRole("img", { name: /が入れ替わる/ })
    .getAttribute("aria-label");
}

function countHints(): number {
  return document.querySelectorAll("[data-hint-cells]").length;
}

describe("TouchableAlternationExample", () => {
  test("押すたびに図のとおりに入れ替わり、赤くせず、手がかりを出したままにすること", () => {
    renderExample(primaryAlternationFigure);

    const names = [1, 2, 3].map(() => {
      fireEvent.click(getCell());
      return [getCell().getAttribute("aria-label"), countHints()];
    });

    expect(names).toEqual([
      ["1行1列 テント", 1],
      ["1行1列 空き地", 1],
      ["1行1列 テント", 1],
    ]);
  });

  test("図の読み上げに、入れ替わる姿と今の姿を入れること", () => {
    renderExample(primaryAlternationFigure);
    fireEvent.click(getCell());

    const order = readOrder();

    expect(order).toBe("押すたびに空き地とテントが入れ替わる。今はテント");
  });

  test("右クリックのたびに、空き地と張らない印が入れ替わること", () => {
    renderExample(secondaryAlternationFigure);

    const names = [1, 2, 3].map(() => {
      fireEvent.contextMenu(getCell());
      return getCell().getAttribute("aria-label");
    });

    expect(names).toEqual([
      "1行1列 張らない印",
      "1行1列 空き地",
      "1行1列 張らない印",
    ]);
    expect(readOrder()).toBe(
      "右クリックでは空き地と張らない印が入れ替わる。今は張らない印",
    );
  });

  test("押すたびに、本番と同じテント・空き地の音を鳴らすこと", () => {
    renderExample(primaryAlternationFigure);
    for (let count = 0; count < 2; count += 1) {
      fireEvent.click(getCell());
    }

    const sounds = vi
      .mocked(playSound)
      .mock.calls.map(
        ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
      );

    expect(sounds).toEqual(["tent-pitched", "emptied"]);
  });

  test("元に戻すと、空き地と手がかりに戻ること", () => {
    renderExample(primaryAlternationFigure);
    fireEvent.click(getCell());
    fireEvent.click(screen.getByRole("button", { name: "例を元に戻す" }));

    const name = getCell().getAttribute("aria-label");

    expect(name).toBe("1行1列 空き地");
    expect(countHints()).toBe(1);
  });

  test("押すだけの例なので、触れた指で画面を送れること", () => {
    renderExample(primaryAlternationFigure);

    const board = document.querySelector(".touch-none");

    expect(board).toBeNull();
  });
});
