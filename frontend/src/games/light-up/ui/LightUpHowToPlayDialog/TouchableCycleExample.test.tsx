import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  backwardCycleFigure,
  backwardCycleTouchBoard,
  cycleFigure,
  cycleTouchBoard,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { TouchableCycleExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/TouchableCycleExample";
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

function readCycleDescription(): string | null {
  return screen
    .getByRole("img", { name: /の順に変わる/ })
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

describe("TouchableCycleExample", () => {
  describe("押すたびに巡る例の場合", () => {
    beforeEach(() => {
      render(
        <HowToPlayExamplePanel resettable>
          <TouchableCycleExample cycle={cycleFigure} figure={cycleTouchBoard} />
        </HowToPlayExamplePanel>,
      );
    });

    test("巡る順と今の姿を伝えること", () => {
      const description = readCycleDescription();

      expect(description).toBe(
        "押すたびに空白、電球、置かない印、空白の順に変わる。今は空白",
      );
    });

    test("押すたびに本番の順で変わって本番の音を鳴らし、図の今の姿も替わること", () => {
      const names: string[] = [];
      for (let count = 0; count < 3; count += 1) {
        fireEvent.click(getFloor());
        names.push(readCycleDescription()?.split("今は")[1] ?? "");
      }

      expect(names).toEqual(["電球", "置かない印", "空白"]);
      expect(listPlayedSounds()).toEqual([
        "bulb-lit",
        "mark-placed",
        "emptied",
      ]);
    });

    test("押しても、押す所の手がかりを床に残すこと", () => {
      fireEvent.click(getFloor());

      const hints = countPressHints();

      expect(hints).toBe(1);
    });

    test("右クリックでは逆の順に変わること", () => {
      fireEvent.contextMenu(getFloor());

      const name = getFloor().getAttribute("aria-label");

      expect(name).toContain("置かない印");
    });
  });

  describe("右クリックで巡る例の場合", () => {
    beforeEach(() => {
      render(
        <HowToPlayExamplePanel resettable>
          <TouchableCycleExample
            cycle={backwardCycleFigure}
            figure={backwardCycleTouchBoard}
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

    test("逆の巡る順を伝えること", () => {
      const description = readCycleDescription();

      expect(description).toBe(
        "右クリックでは空白、置かない印、電球、空白の順に変わる。今は空白",
      );
    });

    test("右クリックで印・電球の順に変わり、図の今の姿も替わること", () => {
      fireEvent.contextMenu(getFloor());
      const first = readCycleDescription()?.split("今は")[1];
      fireEvent.contextMenu(getFloor());

      const second = readCycleDescription()?.split("今は")[1];

      expect([first, second]).toEqual(["置かない印", "電球"]);
    });
  });
});
