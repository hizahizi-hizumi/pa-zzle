import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  alternationFigure,
  type LoopPuzzleAlternationFigure,
  secondaryAlternationFigure,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { TouchableAlternationExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/TouchableAlternationExample";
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

function renderExample(alternation: LoopPuzzleAlternationFigure) {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableAlternationExample alternation={alternation} />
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

function readAlternationDescription(): string | null {
  return screen
    .getByRole("img", { name: /が入れ替わる/ })
    .getAttribute("aria-label");
}

describe("TouchableAlternationExample", () => {
  describe("押すたびに変わる例の場合", () => {
    beforeEach(() => {
      renderExample(alternationFigure);
    });

    test("入れ替わる2つの姿と今の姿を伝えること", () => {
      const description = readAlternationDescription();

      expect(description).toBe("押すたびに空白と線が入れ替わる。今は空白");
    });

    test("押すと、図の今の姿が次へ進み、手がかりは残ること", () => {
      press(topLeftEdge);

      const description = readAlternationDescription();
      const hints = document.querySelectorAll("[data-how-to-play-press-hint]");

      expect(description).toContain("今は線");
      expect(hints).toHaveLength(1);
    });

    test("手がかりの無い辺を押しても、押した辺の姿を図で示すこと", () => {
      press(topLeftEdge);
      press(topLeftEdge);
      press(topRightEdge);

      const description = readAlternationDescription();

      expect(description).toContain("今は線");
    });

    test("右クリックで図に無い×にしても、今は×と伝えること", () => {
      press(topLeftEdge, { button: 2 });

      const description = readAlternationDescription();

      expect(description).toContain("今は×");
    });

    test("2回押すと、線を引く音と消す音を順に鳴らすこと", () => {
      press(topLeftEdge);
      press(topLeftEdge);

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["line-drawn", "emptied"]);
    });

    test("元に戻すボタンは押した後だけ押せて、押すと空白に戻ること", () => {
      const before = getResetButton().disabled;
      press(topLeftEdge);
      const pressed = getResetButton().disabled;
      fireEvent.click(getResetButton());

      const description = readAlternationDescription();

      expect([before, pressed]).toEqual([true, false]);
      expect(description).toContain("今は空白");
    });
  });

  describe("右クリックの例の場合", () => {
    beforeEach(() => {
      renderExample(secondaryAlternationFigure);
    });

    test("空白と×が入れ替わることを伝え、右クリックで変わること", () => {
      press(topLeftEdge, { button: 2 });

      const description = readAlternationDescription();

      expect(description).toBe("右クリックでは空白と×が入れ替わる。今は×");
    });
  });
});
