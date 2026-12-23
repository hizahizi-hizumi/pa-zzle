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
  branchRuleExamples,
  crossOperationExample,
  drawOperationExample,
  leftoverRuleExample,
  loopRuleExamples,
  type PearlLoopHowToPlayExample,
  pearlLoopHowToPlayExamples,
  removeOperationExample,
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

function getThreads(): (string | null)[] {
  return Array.from(document.querySelectorAll("[data-thread]"), (thread) =>
    thread.getAttribute("data-thread"),
  );
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: /元に戻す/ });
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

      expect(getThreads()).toEqual(["4 5 6"]);
      expect(listPlayedNames()).toEqual(["line-drawn", "line-drawn"]);
      expect(hasPart("[data-hint]")).toBe(false);
    });

    test("上の段の、真珠も手がかりも無いマスから下へなぞっても、糸を引くこと", () => {
      trace([1.5, 0.5], [1.5, 1.5]);

      expect(getThreads()).toEqual(["1 5"]);
    });

    test("離す前に1つ前のマスへ戻ると、最後の糸を消すこと", () => {
      trace([0.5, 1.5], [1.5, 1.5], [2.5, 1.5], [1.5, 1.5]);

      expect(getThreads()).toEqual(["4 5"]);
    });

    test("元に戻すボタンを、触る前は押せず、触ると押せるようにすること", () => {
      const disabled = [getResetButton().disabled];
      trace([0.5, 1.5], [1.5, 1.5]);
      disabled.push(getResetButton().disabled);

      expect(disabled).toEqual([true, false]);
    });

    test("元に戻すと、最初の盤面と手がかりに戻し、音を鳴らさないこと", () => {
      trace([0.5, 1.5], [1.5, 1.5]);
      vi.mocked(playSound).mockClear();

      fireEvent.click(getResetButton());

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

  describe.each([
    ["輪の例", loopRuleExamples[0]!],
    ["枝分かれの例", branchRuleExamples[0]!],
  ])("輪ができた姿から始まる %s の場合", (_, example) => {
    beforeEach(() => {
      renderExample(example, "loop");
    });

    test.each([
      ["糸の無いマスへ", [1.5, 1.5]],
      ["糸の上を", [0.5, 2.5]],
    ] as const)(
      "%s なぞって戻っても、首飾りにせず、続けてなぞれること",
      (_direction, there) => {
        trace([0.5, 1.5], there, [0.5, 1.5]);
        const afterReturn = [
          hasPart("[data-necklace-thread]"),
          getVerdict(),
          getResetButton().disabled,
        ];
        trace([0.5, 1.5], [1.5, 1.5]);

        expect(afterReturn).toEqual([false, "できる", true]);
        expect(getVerdict()).toBe("できない");
      },
    );

    test("戻ってから指を離さずになぞった糸も引くこと", () => {
      trace([0.5, 1.5], [0.5, 2.5], [0.5, 1.5], [1.5, 1.5]);

      expect(hasPart("[data-branching]")).toBe(true);
    });

    test("糸の無い境目を押すと、首飾りにせず×を付けること", () => {
      press(1, 1.5);

      expect(hasPart("[data-cross]")).toBe(true);
      expect(hasPart("[data-necklace-thread]")).toBe(false);
      expect(getResetButton().disabled).toBe(false);
    });
  });

  test("最初から残っている糸を、揺らさずに見せること", () => {
    renderExample(leftoverRuleExample, "loop");

    const loose = document.querySelector("[data-loose]")!;

    expect(loose.classList.contains("pearl-loop-loose-thread")).toBe(false);
  });

  test("合っていた真珠を破る手を打つと、判定と真珠の印を一緒に替えること", () => {
    renderExample(blackRuleExamples[0]!, "pearl");
    const pearl = document.querySelector("[data-pearl='0']")!;
    const shown = [[getVerdict(), pearl.getAttribute("data-pearl-state")]];

    press(1, 0.5);
    trace([0.5, 1.5], [1.5, 1.5]);
    press(0.5, 2);
    trace([0.5, 0.5], [1.5, 0.5], [1.5, 1.5]);
    shown.push([getVerdict(), pearl.getAttribute("data-pearl-state")]);

    expect(shown).toEqual([
      ["できる", "satisfied"],
      ["できない", "broken"],
    ]);
  });

  test("枝分かれを消すと、判定と枝分かれの印を一緒に替えること", () => {
    renderExample(branchRuleExamples[1]!, "loop");
    const shown = [[getVerdict(), hasPart("[data-branching]")]];

    press(1, 1.5);
    shown.push([getVerdict(), hasPart("[data-branching]")]);

    expect(shown).toEqual([
      ["できない", true],
      ["できる", false],
    ]);
  });

  test("真珠を残した輪を切ると、判定と糸の印を一緒に替えること", () => {
    renderExample(loopRuleExamples[1]!, "loop");
    const shown = [[getVerdict(), hasPart("[data-violated]")]];

    press(1, 2.5);
    shown.push([getVerdict(), hasPart("[data-violated]")]);

    expect(shown).toEqual([
      ["できない", true],
      ["途中", false],
    ]);
  });

  test("×の上をなぞると、×を糸に替えること", () => {
    renderExample(crossOperationExample);
    press(2, 1.5);
    const crossed = hasPart("[data-cross]");

    trace([1.5, 1.5], [2.5, 1.5]);

    expect(crossed).toBe(true);
    expect(hasPart("[data-cross]")).toBe(false);
    expect(getThreads()).toEqual(["5 6"]);
  });

  test("マスの真ん中を押しても、盤面を変えないこと", () => {
    renderExample(removeOperationExample);

    press(1.5, 1.5);

    expect(getThreads()).toEqual(["4 5 6 7"]);
    expect(getResetButton().disabled).toBe(true);
  });

  test.each(pearlLoopHowToPlayExamples.map((example) => [example.id, example]))(
    "%s の例の盤面から始めた指を、画面のスクロールに渡さないこと",
    (_, example) => {
      renderExample(example as PearlLoopHowToPlayExample);

      const accepted = fireEvent.touchStart(getInput());

      expect(accepted).toBe(false);
    },
  );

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
