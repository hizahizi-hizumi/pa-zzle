import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { NURIKABE_CONSECUTIVE_PRESS_MS } from "@/games/nurikabe/session/session";
import {
  clueCellRuleExample,
  islandSizeRuleExamples,
  traceOperationExample,
  undecidedMistakeExamples,
} from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/TouchableExample";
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

function renderInPanel(example: ReactElement): void {
  render(<HowToPlayExamplePanel resettable>{example}</HowToPlayExamplePanel>);
}

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: /^ぬりかべ盤面/ });
}

function listCellNames(): string[] {
  return within(getBoard())
    .getAllByRole("button")
    .map((cell) =>
      cell.getAttribute("aria-label")?.split(" ").slice(1).join(" "),
    )
    .map((name) => name ?? "");
}

// 支援技術用ボタンから本番と同じ1回の押す操作を起こす。
function pressCell(cell: number): void {
  fireEvent.click(within(getBoard()).getAllByRole("button")[cell]!, {
    detail: 0,
  });
}

// 見えない判定は読み上げから外れるので、図のアクセシブル名で取得できる。
function readVerdict(): string {
  let verdict = "";
  screen.getByRole("figure", {
    name: (name) => {
      verdict = name;
      return true;
    },
  });
  return verdict;
}

function getHint(): string | null {
  const hint =
    getBoard().parentElement?.parentElement?.querySelector<HTMLElement>(
      "[data-hinted-cell], [data-traced-cells]",
    );
  return hint?.dataset.hintedCell ?? hint?.dataset.tracedCells ?? null;
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  });
}

function listPlayedSoundUrls(): string[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => (sound as SoundEffect & { url: string }).url);
}

const CELL_PX = 100;

function getCellCenter(cell: number, width: number) {
  return {
    clientX: ((cell % width) + 0.5) * CELL_PX,
    clientY: (Math.floor(cell / width) + 0.5) * CELL_PX,
  };
}

const touch = { pointerId: 1, pointerType: "touch", isPrimary: true };

describe("TouchableExample", () => {
  describe("ルールに合う形の例の場合", () => {
    beforeEach(() => {
      renderInPanel(
        <TouchableExample
          example={islandSizeRuleExamples[0]}
          caption={{ kind: "rule", rule: "islandSize" }}
        />,
      );
      vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 3 * CELL_PX, 2 * CELL_PX),
      );
    });

    test("触る前は、合う判定と、押すとルールに反するマスの手がかりを見せること", () => {
      const verdict = readVerdict();

      expect(verdict).toBe("合う");
      expect(getHint()).toBe("2");
      expect(getResetButton().disabled).toBe(true);
      expect(playSound).not.toHaveBeenCalled();
    });

    test("手がかりのマスを押すと、本番と同じ違反の印と音を返し、判定に反したわけを添えること", () => {
      pressCell(2);

      expect(listCellNames().slice(0, 3)).toEqual([
        "数字2 ルールに合わない",
        "島の印 ルールに合わない",
        "島の印 ルールに合わない",
      ]);
      expect(readVerdict()).toBe("合わない・数字より多い");
      expect(getHint()).toBeNull();
      expect(listPlayedSoundUrls()).toEqual([
        expect.stringContaining("island-marked"),
      ]);
      expect(getResetButton().disabled).toBe(false);
    });

    test("指は、置いたときには受けず、同じマスで離したときに押しとして受けること", () => {
      fireEvent.pointerDown(getBoard(), { ...touch, ...getCellCenter(2, 3) });
      const verdictWhileTouching = readVerdict();

      fireEvent.pointerUp(getBoard(), { ...touch, ...getCellCenter(2, 3) });

      expect(verdictWhileTouching).toBe("合う");
      expect(readVerdict()).toBe("合わない・数字より多い");
    });

    describe("手がかりのマスを押した場合", () => {
      beforeEach(() => {
        pressCell(2);
      });

      test("元に戻すと、触る前の盤面と判定と手がかりに戻ること", () => {
        fireEvent.click(getResetButton());

        expect(readVerdict()).toBe("合う");
        expect(getHint()).toBe("2");
        expect(getResetButton().disabled).toBe(true);
      });
    });
  });

  describe("ほかのルールに反する所を押した場合", () => {
    beforeEach(() => {
      renderInPanel(
        <TouchableExample
          example={islandSizeRuleExamples[0]}
          caption={{ kind: "rule", rule: "islandSize" }}
        />,
      );
    });

    test("例が教えるルールと別の、反したルールのわけを添えること", () => {
      pressCell(5);

      expect(readVerdict()).toBe("合わない・数字の無い島");
    });
  });

  describe("空白を海にするとルールを全部満たす例の場合", () => {
    beforeEach(() => {
      renderInPanel(
        <TouchableExample
          example={undecidedMistakeExamples[0]}
          caption={{ kind: "rule", rule: "islandSize" }}
        />,
      );
    });

    test("触る前は、途中の判定にすること", () => {
      const verdict = readVerdict();

      expect(verdict).toBe("途中");
      expect(listCellNames()).not.toContainEqual(
        expect.stringContaining("ルールに合わない"),
      );
    });

    test("塗り終えても、海を塗る音だけを鳴らし、続けて触れること", () => {
      pressCell(4);

      expect(readVerdict()).toBe("合う");
      expect(listPlayedSoundUrls()).toEqual([
        expect.stringContaining("sea-painted"),
      ]);
      expect(
        within(getBoard()).getAllByRole<HTMLButtonElement>("button")[4]
          ?.disabled,
      ).toBe(false);
    });
  });

  describe("島の印を空白に戻す例の場合", () => {
    beforeEach(() => {
      renderInPanel(<TouchableExample example={{ rows: ["+..2"] }} />);
    });

    test("空白に戻す音を鳴らすこと", () => {
      pressCell(0);

      expect(listPlayedSoundUrls()).toEqual([
        expect.stringContaining("emptied"),
      ]);
    });
  });

  describe("空白を海にするとルールに反する例の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
      renderInPanel(
        <TouchableExample
          example={{ rows: ["3.#", "+.#", "###"] }}
          caption={{ kind: "rule", rule: "seaBlock" }}
        />,
      );
      pressCell(4);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("本番と同じく、続けて押す間合いが明けてから、違反の印と判定を同時に出すこと", () => {
      const held = [listCellNames()[4], readVerdict()];

      act(() => {
        vi.advanceTimersByTime(NURIKABE_CONSECUTIVE_PRESS_MS);
      });

      expect(held).toEqual(["海", "途中"]);
      expect([listCellNames()[4], readVerdict()]).toEqual([
        "海 ルールに合わない",
        "合わない・2×2の海",
      ]);
    });
  });

  describe("数字のマスの例の場合", () => {
    const animate = vi.fn<Element["animate"]>();

    beforeEach(() => {
      animate.mockClear();
      Element.prototype.animate = animate;
      renderInPanel(
        <TouchableExample
          example={clueCellRuleExample}
          caption={{ kind: "clueCell" }}
        />,
      );
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test("数字のマスを押すと、盤面を変えずに数字の揺れと弾く音を返し、手がかりを消すこと", () => {
      pressCell(1);

      expect(listCellNames()).toEqual(["空白", "数字2", "空白"]);
      expect(animate).toHaveBeenCalledOnce();
      expect(listPlayedSoundUrls()).toEqual([
        expect.stringContaining("clue-rejected"),
      ]);
      expect(readVerdict()).toBe("変えられない");
      expect(getHint()).toBeNull();
      expect(getResetButton().disabled).toBe(false);
    });

    test("ほかのマスを押すと、変えられた判定にすること", () => {
      pressCell(0);

      expect(readVerdict()).toBe("変えられた");
    });

    describe("ほかのマスを、もう1回押すと空白に戻る所まで押した場合", () => {
      beforeEach(() => {
        pressCell(0);
        pressCell(0);
      });

      test("押して最初の盤面に戻ると、触る前の判定と手がかりに戻ること", () => {
        pressCell(0);

        expect(readVerdict()).toBe("変えられない");
        expect(getHint()).toBe("1");
        expect(getResetButton().disabled).toBe(true);
      });
    });
  });

  describe("なぞる例の場合", () => {
    beforeEach(() => {
      renderInPanel(<TouchableExample example={traceOperationExample} />);
      vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 4 * CELL_PX, 2 * CELL_PX),
      );
    });

    test("手がかりの範囲を指でなぞると、空白だけが海になり、島の印を残して手がかりを消すこと", () => {
      const hint = getHint();
      fireEvent.pointerDown(getBoard(), { ...touch, ...getCellCenter(0, 4) });
      fireEvent.pointerMove(getBoard(), { ...touch, ...getCellCenter(3, 4) });
      fireEvent.pointerUp(getBoard(), { ...touch, ...getCellCenter(3, 4) });

      expect(hint).toBe("0,1,2,3");
      expect(listCellNames().slice(0, 4)).toEqual(["海", "海", "島の印", "海"]);
      expect(getHint()).toBeNull();
    });

    test("途中までなぞると、残りの範囲の手がかりを、海と空白のどちらの上でも読める色に替えること", () => {
      function getHintGround(): string | undefined {
        return document.querySelector<HTMLElement>(
          "[data-how-to-play-trace-hint]",
        )?.dataset.howToPlayTraceHint;
      }
      const groundBefore = getHintGround();
      fireEvent.pointerDown(getBoard(), { ...touch, ...getCellCenter(0, 4) });
      fireEvent.pointerMove(getBoard(), { ...touch, ...getCellCenter(1, 4) });
      fireEvent.pointerUp(getBoard(), { ...touch, ...getCellCenter(1, 4) });

      expect(groundBefore).toBe("light");
      expect(getHint()).toBe("1,2,3");
      expect(getHintGround()).toBe("mixed");
    });
  });
});
