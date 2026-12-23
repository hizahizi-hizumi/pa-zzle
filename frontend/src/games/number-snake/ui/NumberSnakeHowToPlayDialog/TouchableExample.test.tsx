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

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  });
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
    props: { padShown?: boolean; traceable?: boolean } = {},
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

  describe("続く数字が離れた例の場合", () => {
    beforeEach(() => {
      renderExample(linkedExamples.separated);
    });

    test("始めは、できない形の判定と、押すと直るマスの手がかりを出し、音も元に戻すボタンも出さないこと", () => {
      expect(getShownCaption()).toBe("離れている");
      expect(getHintedName()).toBe("3行3列 2 離れている");
      expect(playSound).not.toHaveBeenCalled();
      expect(playLayeredSound).not.toHaveBeenCalled();
      expect(getResetButton().disabled).toBe(true);
    });

    test("手がかりどおりに外して置くと、判定を替え、手がかりを消し、置いた音を鳴らすこと", () => {
      fireEvent.click(getCell(/^3行3列/));
      const hintedAfterRemoving = getHintedName();
      fireEvent.click(getCell(/^2行2列/));

      expect(hintedAfterRemoving).toBe("2行2列 空き");
      expect(getShownCaption()).toBe("隣り合っている");
      expect(getHintedName()).toBeNull();
      expect(playLayeredSound).toHaveBeenCalledOnce();
    });

    test("元に戻すと、始めの盤面と手がかりに戻り、元に戻すボタンが消えること", () => {
      fireEvent.click(getCell(/^3行3列/));
      const enabledAfterMove = !getResetButton().disabled;

      fireEvent.click(getResetButton());

      expect(enabledAfterMove).toBe(true);
      expect(getShownCaption()).toBe("離れている");
      expect(getHintedName()).toBe("3行3列 2 離れている");
      expect(getResetButton().disabled).toBe(true);
    });

    test("自分で始めの形に戻しても、元に戻すボタンが消え、手がかりがまた出ること", () => {
      fireEvent.click(getCell(/^3行3列/));
      fireEvent.click(getCell(/^3行3列/));

      expect(getResetButton().disabled).toBe(true);
      expect(getHintedName()).toBe("3行3列 2 離れている");
    });
  });

  describe("数字を選んで置く例の場合", () => {
    beforeEach(() => {
      renderExample(operationExamples.place, { padShown: true });
    });

    test("並んだ数字を選ぶと、手がかりが数字からマスへ移ること", () => {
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

  describe("なぞる例の場合", () => {
    beforeEach(() => {
      renderExample(operationExamples.traceToSmaller, { traceable: true });
      vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 300, 300),
      );
    });

    function pointAt(
      type: "pointerDown" | "pointerMove" | "pointerUp",
      row: number,
      column: number,
    ): void {
      fireEvent[type](getBoard(), {
        pointerId: 1,
        pointerType: "touch",
        isPrimary: true,
        clientX: column * 100 - 50,
        clientY: row * 100 - 50,
      });
    }

    test("9からなぞると、小さい方へ続けて置き、手がかりが指の先へ移ること", () => {
      const hintedAtFirst = getHintedName();
      pointAt("pointerDown", 1, 3);
      pointAt("pointerMove", 2, 2);
      pointAt("pointerMove", 2, 1);
      pointAt("pointerUp", 2, 1);

      expect(hintedAtFirst).toBe("1行3列 9 最初の数字");
      expect(getCell(/^2行2列/).textContent).toBe("8");
      expect(getCell(/^2行1列/).textContent).toBe("7");
      expect(getHintedName()).toBe("2行1列 7");
      expect(playLayeredSound).toHaveBeenCalledTimes(2);
    });
  });

  test("置いた数字を外すと、外した音だけを鳴らすこと", () => {
    renderExample(operationExamples.pressNumbers, { padShown: true });

    fireEvent.click(getCell(/^2行2列 5/));

    expect(playSound).toHaveBeenCalledOnce();
    expect(playLayeredSound).not.toHaveBeenCalled();
  });
});
