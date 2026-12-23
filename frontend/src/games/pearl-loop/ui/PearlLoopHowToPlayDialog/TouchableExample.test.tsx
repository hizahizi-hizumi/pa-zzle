import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { INPUT_REACH } from "@/games/pearl-loop/ui/board/board-geometry";
import {
  blackRuleExamples,
  drawOperationExample,
  leftoverRuleExample,
  type PearlLoopHowToPlayExample,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/TouchableExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const CELL_PX = 40;

function renderExample(
  example: PearlLoopHowToPlayExample,
  rule?: "pearl" | "loop",
): void {
  const { columns, rows } = example.board;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, (columns + 1) * CELL_PX, (rows + 1) * CELL_PX),
  );
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableExample example={example} rule={rule} />
    </HowToPlayExamplePanel>,
  );
}

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: /盤面/ });
}

function getInput(): Element {
  return getBoard().querySelector("[data-board-input]")!;
}

/** マスの一辺を 1 とした座標を、画面の座標へ直す。 */
function at(x: number, y: number) {
  return {
    pointerId: 1,
    isPrimary: true,
    pointerType: "touch",
    clientX: (x + INPUT_REACH) * CELL_PX,
    clientY: (y + INPUT_REACH) * CELL_PX,
  };
}

function press(x: number, y: number): void {
  fireEvent.pointerDown(getInput(), at(x, y));
  fireEvent.pointerUp(getInput(), at(x, y));
}

function trace(...points: readonly (readonly [number, number])[]): void {
  const [start, ...others] = points;
  fireEvent.pointerDown(getInput(), at(...start!));
  for (const point of others) {
    fireEvent.pointerMove(getInput(), at(...point));
  }
  fireEvent.pointerUp(getInput(), at(...others.at(-1)!));
}

function hasPart(selector: string): boolean {
  return document.querySelector(selector) !== null;
}

function getVerdict(): string | null {
  const shown = document.querySelectorAll(
    '[data-how-to-play-caption-layer][aria-hidden="false"]',
  );
  return shown[0]?.textContent ?? null;
}

function listPlayedNames(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.mocked(playSound).mockClear();
});

describe("TouchableExample", () => {
  describe("引く例の場合", () => {
    beforeEach(() => renderExample(drawOperationExample));

    test("触る前は、手がかりを出し、音を鳴らさないこと", () => {
      const hinted = hasPart("[data-hint='trace']");

      expect(hinted).toBe(true);
      expect(playSound).not.toHaveBeenCalled();
    });

    test("手がかりどおりになぞると、糸を引いて本番の音を鳴らし、手がかりを消すこと", () => {
      trace([0.5, 1.5], [1.5, 1.5], [2.5, 1.5]);

      const thread = document
        .querySelector("[data-thread]")
        ?.getAttribute("data-thread");

      expect(thread).toBe("4 5 6");
      expect(listPlayedNames()).toEqual(["line-drawn", "line-drawn"]);
      expect(hasPart("[data-hint]")).toBe(false);
    });

    test("元に戻すと、最初の盤面と手がかりに戻し、音を鳴らさないこと", () => {
      trace([0.5, 1.5], [1.5, 1.5]);
      vi.mocked(playSound).mockClear();

      fireEvent.click(screen.getByRole("button", { name: /元に戻す/ }));

      expect(hasPart("[data-thread]")).toBe(false);
      expect(hasPart("[data-hint='trace']")).toBe(true);
      expect(playSound).not.toHaveBeenCalled();
    });
  });

  test("できない例を手がかりどおりに直すと、判定ができるに替わること", () => {
    renderExample(blackRuleExamples[1]!, "pearl");
    const verdicts = [getVerdict()];
    press(1.5, 1);
    verdicts.push(getVerdict());
    trace([1.5, 0.5], [2.5, 0.5]);
    verdicts.push(getVerdict());

    expect(verdicts).toEqual(["できない", "途中", "できる"]);
  });

  describe("余った糸を消した場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true })),
      );
      vi.useFakeTimers();
      renderExample(leftoverRuleExample, "loop");
      press(3.5, 1);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("できるに替えて首飾りを見せ、クリア音は鳴らさないこと", () => {
      act(() => vi.runAllTimers());

      const gathered = hasPart("[data-necklace-thread]");

      expect(gathered).toBe(true);
      expect(getVerdict()).toBe("できる");
      expect(listPlayedNames()).toEqual(["emptied"]);
    });
  });

  test("読み上げ名を、本番の盤面と同じにすること", () => {
    renderExample(blackRuleExamples[0]!, "pearl");

    const name = within(getBoard()).getAllByRole("button")[0]?.textContent;

    expect(name).toBe("1行1列 黒い真珠 決まりに合う 右に糸 下に糸");
  });
});
