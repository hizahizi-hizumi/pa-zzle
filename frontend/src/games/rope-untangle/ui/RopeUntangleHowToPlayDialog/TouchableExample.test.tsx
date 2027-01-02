import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  createHowToPlayExampleSelections,
  HowToPlayExampleSelectionsContext,
} from "@/components/how-to-play-example-selection";
import {
  getHolePoints,
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
} from "@/games/rope-untangle/puzzle/board-geometry";
import {
  carryOperationExample,
  coverRuleExample,
  pinRuleExample,
  pressOperationExample,
  type RopeUntangleHowToPlayExample,
  solvedRuleExample,
  untangledRuleExample,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/TouchableExample";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const selections = createHowToPlayExampleSelections();

function renderExample(
  example: RopeUntangleHowToPlayExample,
  caption?: "marks" | "progress",
): void {
  render(
    <HowToPlayExampleSelectionsContext value={selections}>
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={example} caption={caption} />
      </HowToPlayExamplePanel>
    </HowToPlayExampleSelectionsContext>,
  );
}

function getHole(hole: number): HTMLElement {
  return screen.getByRole("button", { name: new RegExp(`^穴${hole + 1} `) });
}

function pressHoles(...holes: readonly number[]): void {
  for (const hole of holes) {
    fireEvent.click(getHole(hole));
  }
}

function firePointer(
  type: "pointerDown" | "pointerMove" | "pointerUp",
  target: Element,
  hole: number | null,
  pointerType: "mouse" | "touch",
): void {
  const nowhere = {
    x: ROPE_UNTANGLE_BOARD_WIDTH / 2,
    y: ROPE_UNTANGLE_BOARD_HEIGHT / 2,
  };
  const { x, y } = hole === null ? nowhere : getHolePoints(10)[hole]!;
  fireEvent[type](target, {
    pointerId: 1,
    pointerType,
    isPrimary: true,
    clientX: x,
    clientY: y,
  });
}

function carry(fromHole: number, toHole: number | null): void {
  const board = screen.getByRole("group", { name: "ロープほどき盤面" });
  firePointer("pointerDown", board, fromHole, "mouse");
  firePointer("pointerMove", board, toHole, "mouse");
  firePointer("pointerUp", board, toHole, "mouse");
}

function findHintedHole(): number | null {
  const hint = document.querySelector<HTMLElement>(
    "[data-hole]:has([data-how-to-play-press-hint])",
  );
  return hint === null ? null : Number(hint.dataset.hole);
}

function countTones(tone: string): number {
  return document.querySelectorAll(`[data-rope-tone="${tone}"]`).length;
}

function countVerdicts(): number {
  return document.querySelectorAll("[data-end-verdict]").length;
}

function isResettable(): boolean {
  return !screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  }).disabled;
}

function listPlayedSounds(): string[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) =>
      (sound as unknown as { url: string }).url.replace(/^.*\/|\.\w+$/g, ""),
    );
}

beforeEach(() => {
  // 盤の大きさを返さない jsdom で、盤の座標を画面の位置にそのまま使う。
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, ROPE_UNTANGLE_BOARD_WIDTH, ROPE_UNTANGLE_BOARD_HEIGHT),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.mocked(playSound).mockClear();
});

describe("TouchableExample", () => {
  describe("端ごとに動かせるかを見せる例の場合", () => {
    beforeEach(() => {
      renderExample(coverRuleExample, "marks");
    });

    test("触る前は、どの端にも印を付けて凡例を添え、始めの手がかりを出すこと", () => {
      const caption = screen.getByRole("figure").textContent;
      const hintedHole = findHintedHole();

      expect(countVerdicts()).toBe(6);
      expect(caption).toContain("動かせる");
      expect(caption).toContain("動かせない");
      expect(hintedHole).toBe(2);
      expect(isResettable()).toBe(false);
    });

    test("動かせない端を押すと、乗っているロープを赤くして本番の音を鳴らし、次の手がかりへ移ること", () => {
      pressHoles(2);

      const blockingCount = countTones("blocking");
      const hintedHole = findHintedHole();

      expect(blockingCount).toBe(1);
      expect(listPlayedSounds()).toEqual(["rope-held"]);
      expect(hintedHole).toBe(4);
    });

    test("動かせない端を指で押さえると、離す前に、乗っているロープを赤くすること", () => {
      // 端のある穴は 0・2・4・5・7・9 で、動かせるかに関わらず盤が指を受ける。
      const lock = document.querySelectorAll("[data-touch-scroll-lock]")[1]!;
      firePointer("pointerDown", lock, 2, "touch");

      const blockingCount = countTones("blocking");

      expect(blockingCount).toBe(1);
    });
  });

  describe("端ごとの印を見せる例が、手がかりから外れて全部ほどけた場合", () => {
    beforeEach(() => {
      renderExample(solvedRuleExample, "marks");
      pressHoles(4, 1);
    });

    test("印と凡例の代わりに完成と言うこと", () => {
      const figure = screen.getByRole("figure", { name: "完成" });
      const verdictCount = countVerdicts();

      expect(figure).toBeTruthy();
      expect(verdictCount).toBe(0);
    });
  });

  describe("留めてある端の例の場合", () => {
    beforeEach(() => {
      renderExample(pinRuleExample, "marks");
    });

    test("留めてある端を押すと、板を囲んで本番の音を鳴らし、反対の端を指すこと", () => {
      pressHoles(8);

      const blockingPins = document.querySelectorAll("[data-blocking-pin]");
      const hintedHole = findHintedHole();

      expect(blockingPins).toHaveLength(1);
      expect(listPlayedSounds()).toEqual(["rope-held"]);
      expect(hintedHole).toBe(1);
    });
  });

  describe("色が変わる例の場合", () => {
    beforeEach(() => {
      renderExample(untangledRuleExample);
    });

    test("触る前から、ほどけたロープとほどけていないロープの両方を見せること", () => {
      const counts = [countTones("untangled"), countTones("tangled")];

      expect(counts).toEqual([1, 3]);
    });
  });

  describe("完成の例の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      renderExample(solvedRuleExample, "progress");
    });

    test("重なりがある間は、途中と言うこと", () => {
      const caption = screen.getByRole("figure", { name: "途中" });

      expect(caption).toBeTruthy();
    });

    test("重なりが無くなると完成と言い、クリア音は鳴らさないこと", () => {
      pressHoles(4, 1);
      act(() => {
        vi.advanceTimersByTime(10_000);
      });

      const figure = screen.getByRole("figure", { name: "完成" });

      expect(figure).toBeTruthy();
      expect(listPlayedSounds()).toEqual(["rope-plugged", "rope-untangled"]);
    });
  });

  describe("押して動かす例で、手がかりの端を選んでいる場合", () => {
    beforeEach(() => {
      renderExample(pressOperationExample);
      pressHoles(8);
    });

    test("行き先の穴を指し、元に戻せること", () => {
      const hintedHole = findHintedHole();

      expect(hintedHole).toBe(2);
      expect(isResettable()).toBe(true);
    });

    test("元に戻すボタンを押すと、始めの手がかりに戻すこと", () => {
      fireEvent.click(screen.getByLabelText("例を元に戻す"));

      const hintedHole = findHintedHole();

      expect(hintedHole).toBe(8);
      expect(isResettable()).toBe(false);
    });

    test.each([
      ["盤の外を押す", () => fireEvent.pointerDown(document.body)],
      [
        "Esc を受けた遊び方の画面が、選びを解く",
        () =>
          act(() => {
            selections.cancelAll();
          }),
      ],
    ] as const)("%sと、選びを外すこと", (_, release) => {
      release();

      const hintedHole = findHintedHole();

      expect(hintedHole).toBe(8);
    });
  });

  describe("端を運ぶ例の場合", () => {
    function hasCarryHint(): boolean {
      return document.querySelector("[data-how-to-play-trace-hint]") !== null;
    }

    beforeEach(() => {
      renderExample(carryOperationExample);
    });

    test("触る前は、運ぶ手がかりを出すこと", () => {
      const hinted = hasCarryHint();

      expect(hinted).toBe(true);
    });

    test("端を運んで離すと、そこへ動かし、手がかりを消すこと", () => {
      carry(5, 4);

      const label = getHole(4).getAttribute("aria-label");

      expect(label).toBe("穴5 ロープ2の端 動かせる");
      expect(hasCarryHint()).toBe(false);
      expect(listPlayedSounds()).toEqual(["rope-plugged"]);
    });

    test("ふさがった穴で離すと、動かさずに本番の音を鳴らすこと", () => {
      carry(5, 7);

      const label = getHole(5).getAttribute("aria-label");

      expect(label).toBe("穴6 ロープ2の端 動かせる");
      expect(listPlayedSounds()).toEqual(["rope-held"]);
    });
  });
});
