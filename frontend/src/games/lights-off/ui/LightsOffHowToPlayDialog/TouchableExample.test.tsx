import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  type LightsOffHowToPlayExample,
  overlapReadingExample,
  pressOperationExample,
  solvedRuleExample,
  toggleRuleExamples,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/TouchableExample";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

function getCell(position: string): HTMLElement {
  return screen.getByRole("button", { name: new RegExp(`^${position} `) });
}

function listMarkedCells(): (string | undefined)[] {
  return screen
    .getAllByRole("button", { name: /灯 印$/ })
    .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
}

function listHintedCells(): (string | undefined)[] {
  return screen
    .getAllByRole("button")
    .filter((button) => button.querySelector("[data-how-to-play-press-hint]"))
    .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
}

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

function renderExample(example: LightsOffHowToPlayExample) {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableExample
        example={example}
        renderCaption={({ pressedCells }) => `押した数 ${pressedCells.length}`}
      />
    </HowToPlayExamplePanel>,
  );
}

describe("TouchableExample", () => {
  describe("明かりの入れ替わりの例の場合", () => {
    beforeEach(() => {
      renderExample(toggleRuleExamples[0]);
    });

    test("前の指を離す前に次のマスへ触れても、2つとも押したことにすること", () => {
      const touch = { pointerType: "touch", clientX: 0, clientY: 0 };
      const first = getCell("1行1列");
      const second = getCell("3行3列");
      fireEvent.pointerDown(first, { ...touch, pointerId: 1 });
      fireEvent.pointerDown(second, { ...touch, pointerId: 2 });
      fireEvent.pointerUp(first, { ...touch, pointerId: 1 });
      fireEvent.pointerUp(second, { ...touch, pointerId: 2 });

      const markedCells = listMarkedCells();

      expect(markedCells).toEqual(["1行1列", "3行3列"]);
    });
  });

  describe("1回押すと完成する例の場合", () => {
    beforeEach(() => {
      renderExample(solvedRuleExample);
    });

    test("明かりが全部消えても、押した音だけを鳴らし、クリア音を鳴らさないこと", () => {
      fireEvent.click(getCell("2行2列"));

      const sounds = vi
        .mocked(playSound)
        .mock.calls.map(([sound]) => sound.url.match(/([\w-]+)\.flac/)?.[1]);

      expect(sounds).toEqual(["mark-placed"]);
    });
  });

  describe("手がかりが2マス続く例の場合", () => {
    beforeEach(() => {
      renderExample(overlapReadingExample);
    });

    test("手がかりのマスを押すと次のマスを指し、最後まで押すと消えること", () => {
      const hints = [listHintedCells()];
      fireEvent.click(getCell("2行2列"));
      hints.push(listHintedCells());
      fireEvent.click(getCell("2行3列"));
      hints.push(listHintedCells());

      expect(hints).toEqual([["2行2列"], ["2行3列"], []]);
    });

    test("手がかりに無いマスを押すと消え、そのマスを押し直して途中の盤面に戻すと、続きのマスを指すこと", () => {
      fireEvent.click(getCell("2行2列"));
      fireEvent.click(getCell("4行4列"));
      const strayedHints = listHintedCells();
      fireEvent.click(getCell("4行4列"));

      const returnedHints = listHintedCells();

      expect(strayedHints).toEqual([]);
      expect(returnedHints).toEqual(["2行3列"]);
    });

    test("触った後だけ元に戻すボタンを使え、押すと印を消して手がかりを出し直すこと", () => {
      const reset = screen.getByLabelText("例を元に戻す");
      const disabledBefore = reset.hasAttribute("disabled");
      fireEvent.click(getCell("2行2列"));
      fireEvent.click(reset);

      const markedCells = screen.queryAllByRole("button", { name: /灯 印$/ });

      expect(disabledBefore).toBe(true);
      expect(screen.queryByText("押した数 0")).not.toBeNull();
      expect(markedCells).toEqual([]);
      expect(listHintedCells()).toEqual(["2行2列"]);
    });
  });

  describe("同じマスを2回押す例の場合", () => {
    beforeEach(() => {
      renderExample(pressOperationExample);
    });

    test("押すたびに同じマスを指し、印が付く音と消える音を鳴らすこと", () => {
      fireEvent.click(getCell("2行2列"));
      const hints = [listHintedCells()];
      fireEvent.click(getCell("2行2列"));
      hints.push(listHintedCells());

      const sounds = vi
        .mocked(playSound)
        .mock.calls.map(([sound]) => sound.url.match(/([\w-]+)\.flac/)?.[1]);

      expect(hints).toEqual([["2行2列"], ["2行2列"]]);
      expect(sounds).toEqual(["mark-placed", "mark-removed"]);
    });
  });
});
