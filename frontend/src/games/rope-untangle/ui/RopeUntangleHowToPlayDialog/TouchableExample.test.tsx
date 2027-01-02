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
  topRuleExample,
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
  caption?: "marks" | "solved",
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

function carry(fromHole: number, toHole: number | null): void {
  const points = getHolePoints(10);
  const nowhere = {
    x: ROPE_UNTANGLE_BOARD_WIDTH / 2,
    y: ROPE_UNTANGLE_BOARD_HEIGHT / 2,
  };
  const board = screen.getByRole("group", { name: "ロープほどき盤面" });
  const pointer = { pointerId: 1, pointerType: "mouse", isPrimary: true };
  const from = points[fromHole]!;
  const to = toHole === null ? nowhere : points[toHole]!;
  fireEvent.pointerDown(board, {
    ...pointer,
    clientX: from.x,
    clientY: from.y,
  });
  fireEvent.pointerMove(board, { ...pointer, clientX: to.x, clientY: to.y });
  fireEvent.pointerUp(board, { ...pointer, clientX: to.x, clientY: to.y });
}

function findHintedHole(): number | null {
  const hint = document.querySelector<HTMLElement>(
    "[data-hole]:has([data-how-to-play-press-hint])",
  );
  return hint === null ? null : Number(hint.dataset.hole);
}

function listMovableHoles(): number[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>("[data-end-verdict]"),
    (mark) => mark.dataset.endVerdict!.split(":"),
  ).flatMap(([hole, verdict]) => (verdict === "allowed" ? [Number(hole)] : []));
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
  describe("上に乗っているロープをどける例の場合", () => {
    beforeEach(() => {
      renderExample(coverRuleExample, "marks");
    });

    test("触る前は、上に何も乗っていないロープの両端だけに動かせる印を付けること", () => {
      const movableHoles = listMovableHoles();

      expect(movableHoles).toEqual([0, 4]);
      expect(findHintedHole()).toBe(2);
      expect(isResettable()).toBe(false);
    });

    test("動かせない端を押すと、乗っているロープを赤くして本番の音を鳴らし、次にそのロープの端を指すこと", () => {
      pressHoles(2);

      const blockingRopes = document.querySelectorAll(
        '[data-rope-tone="blocking"]',
      );

      expect(blockingRopes).toHaveLength(1);
      expect(listPlayedSounds()).toEqual(["rope-held"]);
      expect(findHintedHole()).toBe(4);
    });

    test("上のロープをどけると、下のロープの端の印も動かせるに替え、手がかりを消すこと", () => {
      pressHoles(2, 4, 1);

      const movableHoles = listMovableHoles();

      expect(movableHoles).toEqual([0, 1, 2, 7]);
      expect(listPlayedSounds()).toEqual([
        "rope-held",
        "rope-plugged",
        "rope-untangled",
      ]);
      expect(findHintedHole()).toBeNull();
    });

    test("元に戻すボタンを押すと、始めの盤と手がかりに戻すこと", () => {
      pressHoles(2, 4, 1);
      fireEvent.click(screen.getByLabelText("例を元に戻す"));

      const movableHoles = listMovableHoles();

      expect(movableHoles).toEqual([0, 4]);
      expect(findHintedHole()).toBe(2);
      expect(isResettable()).toBe(false);
    });
  });

  test("上に乗る例では、乗られたロープの端の印を動かせないに替えること", () => {
    renderExample(topRuleExample, "marks");

    const before = listMovableHoles();
    pressHoles(1, 4);
    const after = listMovableHoles();

    expect(before).toEqual([0, 1, 2, 7]);
    expect(after).toEqual([0, 4]);
  });

  test("留めてある端の例では、反対の端だけに動かせる印を付け、押すと板を囲むこと", () => {
    renderExample(pinRuleExample, "marks");

    const movableHoles = listMovableHoles();
    pressHoles(8);
    const blockingPins = document.querySelectorAll("[data-blocking-pin]");

    expect(movableHoles).toEqual([1]);
    expect(blockingPins).toHaveLength(1);
  });

  describe("完成の例の場合", () => {
    beforeEach(() => {
      renderExample(solvedRuleExample, "solved");
    });

    test("重なりがある間は途中、無くなると完成と言い、クリア音は鳴らさないこと", () => {
      vi.useFakeTimers();
      const before = screen.getByRole("figure").textContent;
      pressHoles(4, 1);
      act(() => {
        vi.advanceTimersByTime(10_000);
      });

      const figure = screen.getByRole("figure", { name: "完成" });

      expect(before).toContain("途中");
      expect(figure).toBeTruthy();
      expect(listPlayedSounds()).toEqual(["rope-plugged", "rope-untangled"]);
    });
  });

  describe("押して動かす例で、手がかりの端を選んでいる場合", () => {
    beforeEach(() => {
      renderExample(pressOperationExample);
      pressHoles(8);
    });

    test("手がかりで、行き先の穴を指すこと", () => {
      const hintedHole = findHintedHole();

      expect(hintedHole).toBe(2);
      expect(isResettable()).toBe(true);
    });

    const releases = [
      ["同じ端をもう一度押す", () => pressHoles(8)],
      ["盤の外を押す", () => fireEvent.pointerDown(document.body)],
      ["その端を運んで、穴の無い所で離す", () => carry(8, null)],
      [
        "Esc を受けた遊び方の画面が、選びを解く",
        () =>
          act(() => {
            selections.cancelAll();
          }),
      ],
    ] as const;

    test.each(releases)(
      "%sと、選びを外して手がかりをその端へ戻すこと",
      (_, release) => {
        release();

        const hintedHole = findHintedHole();

        expect(hintedHole).toBe(8);
        expect(isResettable()).toBe(false);
      },
    );
  });

  test("手がかりに無い端を動かすと手がかりを消し、始めの盤に戻すとまた出すこと", () => {
    renderExample(pressOperationExample);

    pressHoles(1, 2);
    const strayed = findHintedHole();
    pressHoles(2, 1);
    const returned = findHintedHole();

    expect(strayed).toBeNull();
    expect(returned).toBe(8);
  });

  describe("端を運ぶ例の場合", () => {
    function hasCarryHint(): boolean {
      return document.querySelector("[data-how-to-play-trace-hint]") !== null;
    }

    beforeEach(() => {
      renderExample(carryOperationExample);
    });

    test("端を運んで離すと、そこへ動かし、手がかりを消すこと", () => {
      const before = hasCarryHint();
      carry(6, 8);
      const after = hasCarryHint();

      expect(before).toBe(true);
      expect(after).toBe(false);
      expect(getHole(8).getAttribute("aria-label")).toBe(
        "穴9 ロープ3の端 動かせる",
      );
    });

    test("ふさがった穴で離すと、動かさずに本番の音を鳴らし、手がかりを残すこと", () => {
      carry(6, 7);

      const hinted = hasCarryHint();

      expect(hinted).toBe(true);
      expect(listPlayedSounds()).toEqual(["rope-held"]);
    });
  });
});
