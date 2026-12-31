import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  backwardCycleFigures,
  backwardCycleTouchBoard,
  cycleFigures,
  cycleTouchBoard,
} from "@/games/takuzu/ui/TakuzuHowToPlayDialog/figure-boards";
import { TouchableCycleExample } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/TouchableCycleExample";
import {
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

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

function readCycleDescription(): string | null {
  return screen
    .getByRole("img", { name: /の順に変わる/ })
    .getAttribute("aria-label");
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  });
}

describe("TouchableCycleExample", () => {
  describe("押すたびに巡る例の場合", () => {
    beforeEach(() => {
      render(
        <HowToPlayExamplePanel resettable>
          <TouchableCycleExample cycle={cycleFigures} board={cycleTouchBoard} />
        </HowToPlayExamplePanel>,
      );
    });

    test("巡る順と、最後から最初へ戻ることと、今の姿を伝えること", () => {
      const description = readCycleDescription();

      expect(description).toBe(
        "空き、0、1の順に変わる。1の次は空きに戻る。今は空き",
      );
    });

    test("マスを押すと本番の順で変わり、巡る順の図の今の姿もそれに合わせて替わり、元に戻すボタンを使えるようにすること", () => {
      fireEvent.click(screen.getByRole("button", { name: /^1行1列 空き/ }));
      const current = readCycleDescription()?.split("。").at(-1);
      const resetDisabled = getResetButton().disabled;

      expect(current).toBe("今は0");
      expect(resetDisabled).toBe(false);
    });

    test("触る前は、マスに押す所の手がかりを付け、元に戻すボタンを使えなくしておくこと", () => {
      const cell = screen.getByRole("button", { name: /^1行1列/ });
      const reset = getResetButton();

      expect(cell.getAttribute("aria-label")).toBe("1行1列 空き 押すと0");
      expect(reset.disabled).toBe(true);
    });

    test("マスを押すと、本番と同じ置いた音を、回数の多い操作の揺らぎを付けて鳴らすこと", () => {
      fireEvent.click(screen.getByRole("button", { name: /^1行1列 空き/ }));

      const sounds = vi
        .mocked(playSound)
        .mock.calls.map(([sound, options]) => ({
          name: (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
          variation: options?.variation,
        }));

      expect(sounds).toEqual([
        { name: "tile-a-placed", variation: REPEATED_SOUND_VARIATION },
      ]);
    });
  });

  describe("右クリックで巡る例の場合", () => {
    beforeEach(() => {
      render(
        <HowToPlayExamplePanel resettable>
          <TouchableCycleExample
            cycle={backwardCycleFigures}
            board={backwardCycleTouchBoard}
          />
        </HowToPlayExamplePanel>,
      );
    });

    test("右クリックで巡る逆の順と、今の姿を伝え、マスに右クリックで入る数字を示すこと", () => {
      const description = readCycleDescription();
      const cell = screen.getByRole("button", { name: /^1行1列/ });

      expect(description).toBe(
        "右クリックでは1、0、空きの順に変わる。空きの次は1に戻る。今は空き",
      );
      expect(cell.getAttribute("aria-label")).toBe("1行1列 空き 押すと1");
    });

    test("マウスで右クリックすると本番と同じく逆の順に変わり、図の今の姿と手がかりもそれに合わせること", () => {
      const cell = screen.getByRole("button", { name: /^1行1列/ });

      fireEvent.pointerDown(cell, { pointerType: "mouse" });
      fireEvent.contextMenu(cell);

      expect(readCycleDescription()?.split("。").at(-1)).toBe("今は1");
      expect(
        screen
          .getByRole("button", { name: /^1行1列/ })
          .getAttribute("aria-label"),
      ).toBe("1行1列 1");
    });
  });
});
