import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  linkedExamples,
  type NumberSnakeExampleDefinition,
  operationExamples,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/TouchableExample";
import { playLayeredSound, playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: "ナンバースネーク盤面" });
}

function getCell(name: RegExp): HTMLElement {
  return within(getBoard()).getByRole("button", { name });
}

function getHintedName(): string | null {
  return (
    document
      .querySelector("[data-how-to-play-press-hint-pointer]")
      ?.closest("button")
      ?.getAttribute("aria-label") ?? null
  );
}

function getShownCaption(): string {
  return Array.from(
    document.querySelectorAll('figcaption [aria-hidden="false"]'),
    (layer) => layer.textContent,
  ).join();
}

describe("TouchableExample", () => {
  function renderExample(
    example: NumberSnakeExampleDefinition,
    props: { padShown?: boolean } = {},
  ) {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={example} {...props} />
      </HowToPlayExamplePanel>,
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(cleanup);

  describe("続く数字が隣り合う例の場合", () => {
    beforeEach(() => {
      renderExample(linkedExamples.connected);
    });

    test("始めは、できる形の判定と、押すと崩れるマスの手がかりを出し、音を鳴らさないこと", () => {
      expect(getShownCaption()).toBe("隣り合う");
      expect(getHintedName()).toBe("3行3列 空き");
      expect(playLayeredSound).not.toHaveBeenCalled();
    });

    test("手がかりのマスを押すと、判定を替え、手がかりを消し、置いた音を鳴らすこと", () => {
      fireEvent.click(getCell(/^3行3列/));

      expect(getCell(/^3行3列/).getAttribute("aria-label")).toBe(
        "3行3列 4 離れている",
      );
      expect(getShownCaption()).toBe("離れている");
      expect(getHintedName()).toBeNull();
      expect(playLayeredSound).toHaveBeenCalledOnce();
    });

    test("元に戻すと、始めの盤面と手がかりに戻ること", () => {
      fireEvent.click(getCell(/^3行3列/));

      fireEvent.click(screen.getByRole("button", { name: "例を元に戻す" }));

      expect(getShownCaption()).toBe("隣り合う");
      expect(getHintedName()).toBe("3行3列 空き");
    });
  });

  describe("数字を選んで置く例の場合", () => {
    beforeEach(() => {
      renderExample(operationExamples.place, { padShown: true });
    });

    test("下の数字を選ぶと、手がかりが数字からマスへ移ること", () => {
      const hintedAtFirst = getHintedName();

      fireEvent.click(screen.getByRole("button", { name: "5" }));

      expect(hintedAtFirst).toBe("5");
      expect(getHintedName()).toBe("2行2列 空き");
      expect(
        screen
          .getByRole("button", { pressed: true })
          .getAttribute("aria-label"),
      ).toBe("5");
    });
  });

  test("置いた数字を外すと、外した音だけを鳴らすこと", () => {
    renderExample(operationExamples.remove, { padShown: true });

    fireEvent.click(getCell(/^2行2列 5/));

    expect(playSound).toHaveBeenCalledOnce();
    expect(playLayeredSound).not.toHaveBeenCalled();
  });
});
