import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  backwardCycleFigure,
  cycleFigure,
  type LoopPuzzleCycleFigure,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { TouchableCycleExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/TouchableCycleExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: /元に戻す/ });
}

/** 辺の中央の座標。盤面は横2マス縦1マスで、点の間隔を 100px とする。押せる範囲は端の点から半分だけ外側まである。 */
const topLeftEdge = { clientX: 100, clientY: 50 };
const topRightEdge = { clientX: 200, clientY: 50 };

function renderExample(cycle: LoopPuzzleCycleFigure) {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableCycleExample cycle={cycle} />
    </HowToPlayExamplePanel>,
  );
}

function press(
  point: { clientX: number; clientY: number },
  mouse: { button: number } = { button: 0 },
) {
  const input = screen
    .getByRole("group", { name: "ループパズル盤面 1行2列" })
    .querySelector("[data-board-input]");
  if (input === null) {
    throw new Error("盤面の入力の範囲が無い");
  }
  vi.spyOn(input, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 300, 200),
  );
  const init = {
    pointerId: 1,
    pointerType: "mouse",
    isPrimary: true,
    ...mouse,
    ...point,
  };
  fireEvent.pointerDown(input, init);
  fireEvent.pointerUp(input, init);
}

function readCycleDescription(): string | null {
  return screen
    .getByRole("img", { name: /の順に変わる/ })
    .getAttribute("aria-label");
}

describe("TouchableCycleExample", () => {
  describe("押すたびに変わる例の場合", () => {
    beforeEach(() => {
      renderExample(cycleFigure);
    });

    test("変わる順と今の姿を伝えること", () => {
      const description = readCycleDescription();

      expect(description).toBe("押すたびに空白、線、×の順に変わる。今は空白");
    });

    test("押すと、図の今の姿が次へ進み、手がかりは残ること", () => {
      press(topLeftEdge);

      const description = readCycleDescription();
      const hints = document.querySelectorAll("[data-how-to-play-press-hint]");

      expect(description).toContain("今は線");
      expect(hints).toHaveLength(1);
    });

    test("手がかりの無い辺を押しても、押した辺の姿を図で示すこと", () => {
      press(topLeftEdge);
      press(topRightEdge);
      press(topRightEdge);

      const description = readCycleDescription();

      expect(description).toContain("今は×");
    });

    test("1周押すと、線・×・空白の本番の音を順に鳴らすこと", () => {
      press(topLeftEdge);
      press(topLeftEdge);
      press(topLeftEdge);

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["line-drawn", "cross-marked", "emptied"]);
    });

    test("元に戻すボタンは押した後だけ押せて、押すと空白に戻ること", () => {
      const before = getResetButton().disabled;
      press(topLeftEdge);
      const pressed = getResetButton().disabled;
      fireEvent.click(getResetButton());

      const description = readCycleDescription();

      expect([before, pressed]).toEqual([true, false]);
      expect(description).toContain("今は空白");
    });
  });

  describe("右クリックの例の場合", () => {
    beforeEach(() => {
      renderExample(backwardCycleFigure);
    });

    test("逆の順を伝え、右クリックで進むこと", () => {
      press(topLeftEdge, { button: 2 });

      const description = readCycleDescription();

      expect(description).toBe("右クリックでは空白、×、線の順に変わる。今は×");
    });
  });
});
