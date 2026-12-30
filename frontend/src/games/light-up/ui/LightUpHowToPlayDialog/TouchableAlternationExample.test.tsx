import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  alternationFigure,
  secondaryAlternationFigure,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { TouchableAlternationExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/TouchableAlternationExample";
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

function readAlternationDescription(): string | null {
  return screen
    .getByRole("img", { name: /が入れ替わる/ })
    .getAttribute("aria-label");
}

function getFloor(): HTMLElement {
  return screen.getByRole("button", { name: /^1行1列/ });
}

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

function countPressHints(): number {
  return document.querySelectorAll("[data-how-to-play-press-hint]").length;
}

describe("TouchableAlternationExample", () => {
  describe("押すたびに変わる例の場合", () => {
    beforeEach(() => {
      render(
        <HowToPlayExamplePanel resettable>
          <TouchableAlternationExample alternation={alternationFigure} />
        </HowToPlayExamplePanel>,
      );
    });

    test("入れ替わる2つの姿と今の姿を伝えること", () => {
      const description = readAlternationDescription();

      expect(description).toBe("押すたびに空白とカメラが入れ替わる。今は空白");
    });

    test("押すともう一方の姿に変わって本番の音を鳴らし、図の今の姿も替わること", () => {
      fireEvent.click(getFloor());

      const current = readAlternationDescription()?.split("今は")[1];

      expect(current).toBe("カメラ");
      expect(listPlayedSounds()).toEqual(["bulb-lit"]);
    });

    test("押しても、押す所の手がかりを床に残すこと", () => {
      fireEvent.click(getFloor());

      const hints = countPressHints();

      expect(hints).toBe(1);
    });

    describe("カメラを置いている場合", () => {
      beforeEach(() => {
        fireEvent.click(getFloor());
      });

      test("もう一度押すと、カメラを消す音を鳴らし、空白に戻ること", () => {
        fireEvent.click(getFloor());

        const current = readAlternationDescription()?.split("今は")[1];

        expect(current).toBe("空白");
        expect(listPlayedSounds()).toEqual(["bulb-lit", "emptied"]);
      });
    });

    test("右クリックで図に無い置かない印にしても、今は置かない印と伝えること", () => {
      fireEvent.contextMenu(getFloor());

      const current = readAlternationDescription()?.split("今は")[1];

      expect(current).toBe("置かない印");
    });
  });

  describe("右クリックの例の場合", () => {
    beforeEach(() => {
      render(
        <HowToPlayExamplePanel resettable>
          <TouchableAlternationExample
            alternation={secondaryAlternationFigure}
          />
        </HowToPlayExamplePanel>,
      );
    });

    test("押す所の手がかりを、右ボタンを示したマウスで出すこと", () => {
      const mouse = document.querySelector(
        "[data-how-to-play-press-hint] .lucide-mouse-right",
      );

      expect(mouse).not.toBeNull();
    });

    test("空白と置かない印が入れ替わることを伝えること", () => {
      const description = readAlternationDescription();

      expect(description).toBe(
        "右クリックでは空白と置かない印が入れ替わる。今は空白",
      );
    });

    test("右クリックでもう一方の姿に変わり、図の今の姿も替わること", () => {
      fireEvent.contextMenu(getFloor());

      const current = readAlternationDescription()?.split("今は")[1];

      expect(current).toBe("置かない印");
    });
  });
});
