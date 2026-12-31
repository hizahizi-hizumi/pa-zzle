import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  backwardCycleFigure,
  forwardCycleFigure,
  type TentsCycleFigure,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { TouchableCycleExample } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableCycleExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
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

function renderExample(figure: TentsCycleFigure): void {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableCycleExample figure={figure} />
    </HowToPlayExamplePanel>,
  );
}

function getCell(): HTMLElement {
  return screen.getByRole("button", { name: /^1行1列/ });
}

function readOrder(): string | null {
  return screen
    .getByRole("img", { name: /の順に変わる/ })
    .getAttribute("aria-label");
}

function countHints(): number {
  return document.querySelectorAll("[data-hint-cells]").length;
}

describe("TouchableCycleExample", () => {
  test("押すたびに図の順どおりに変わり、赤くせず、手がかりを出したままにすること", () => {
    renderExample(forwardCycleFigure);

    const names = [1, 2, 3].map(() => {
      fireEvent.click(getCell());
      return [getCell().getAttribute("aria-label"), countHints()];
    });

    expect(names).toEqual([
      ["1行1列 テント", 1],
      ["1行1列 張らない印", 1],
      ["1行1列 空き地", 1],
    ]);
  });

  test("図の読み上げに、順と今の姿を入れること", () => {
    renderExample(forwardCycleFigure);
    fireEvent.click(getCell());

    const order = readOrder();

    expect(order).toBe(
      "押すたびに空き地、テント、張らない印、空き地の順に変わる。今はテント",
    );
  });

  test("右クリックでは、図の順どおりに逆へ変わること", () => {
    renderExample(backwardCycleFigure);

    const names = [1, 2, 3].map(() => {
      fireEvent.contextMenu(getCell());
      return getCell().getAttribute("aria-label");
    });

    expect(names).toEqual([
      "1行1列 張らない印",
      "1行1列 テント",
      "1行1列 空き地",
    ]);
    expect(readOrder()).toBe(
      "右クリックでは空き地、張らない印、テント、空き地の順に変わる。今は空き地",
    );
  });

  test("押すたびに、本番と同じテント・張らない印・空き地の音を鳴らすこと", () => {
    renderExample(forwardCycleFigure);
    for (let count = 0; count < 3; count += 1) {
      fireEvent.click(getCell());
    }

    const sounds = vi
      .mocked(playSound)
      .mock.calls.map(
        ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
      );

    expect(sounds).toEqual(["tent-pitched", "grass-grown", "emptied"]);
  });

  test("元に戻すと、空き地と手がかりに戻ること", () => {
    renderExample(forwardCycleFigure);
    fireEvent.click(getCell());
    fireEvent.click(screen.getByRole("button", { name: "例を元に戻す" }));

    const name = getCell().getAttribute("aria-label");

    expect(name).toBe("1行1列 空き地");
    expect(countHints()).toBe(1);
  });

  test("押すだけの例なので、触れた指で画面を送れること", () => {
    renderExample(forwardCycleFigure);

    const board = document.querySelector(".touch-none");

    expect(board).toBeNull();
  });
});
