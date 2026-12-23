import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import type { ReactElement } from "react";
import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  createHowToPlayExampleSelections,
  HowToPlayExampleSelectionsContext,
} from "@/components/how-to-play-example-selection";
import {
  areaExamples,
  cancelExample,
  coverExamples,
  removeExample,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/TouchableExample";
import {
  playLayeredSound,
  playSound,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const cellSide = 100;
const touch = { pointerId: 1, pointerType: "touch", isPrimary: true };

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: "四角に切れ盤面 3行3列" });
}

function getCellCenter(cellIndex: number) {
  return {
    ...touch,
    clientX: ((cellIndex % 3) + 0.5) * cellSide,
    clientY: (Math.floor(cellIndex / 3) + 0.5) * cellSide,
  };
}

function startTrace(startCell: number, endCell: number) {
  fireEvent.pointerDown(getBoard(), getCellCenter(startCell));
  fireEvent.pointerMove(getBoard(), getCellCenter(endCell));
}

function release() {
  fireEvent.pointerUp(getBoard(), touch);
}

function listHintedCells(): (string | undefined)[] {
  return Array.from(
    document.querySelectorAll("[data-how-to-play-press-hint]"),
    (hint) =>
      hint.closest("button")?.getAttribute("aria-label")?.split(" ").at(0),
  );
}

function countPointers(): number {
  return document.querySelectorAll("[data-how-to-play-press-hint-pointer]")
    .length;
}

function getSoundName({ url }: SoundEffect): string | undefined {
  return url.match(/([\w-]+)\.flac/)?.[1];
}

function listDrawnSounds() {
  return vi
    .mocked(playLayeredSound)
    .mock.calls.map(([layers]) =>
      layers.map(({ sound }) => getSoundName(sound)),
    );
}

function isResetDisabled(): boolean {
  return screen.getByLabelText<HTMLButtonElement>("例を元に戻す", {
    selector: "button",
  }).disabled;
}

function renderExample(ui: ReactElement) {
  render(<HowToPlayExamplePanel resettable>{ui}</HowToPlayExamplePanel>);
  vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, cellSide * 3, cellSide * 3),
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("TouchableExample", () => {
  describe("なぞる手を見せるルールの例の場合", () => {
    beforeEach(() => {
      renderExample(<TouchableExample example={areaExamples[0]} rule="area" />);
    });

    test("触る前は判定を添え、始めのマスに指、始めと終わりのマスに枠を付け、元に戻せないこと", () => {
      const figure = screen.getByRole("figure", { name: "6マス" });

      expect(figure).toBeDefined();
      expect(listHintedCells()).toEqual(["1行1列", "2行2列"]);
      expect(countPointers()).toBe(1);
      expect(isResetDisabled()).toBe(true);
    });

    test("なぞっている間は、終わりのマスの枠だけを残すこと", () => {
      startTrace(0, 4);

      const hintedCells = listHintedCells();

      expect(hintedCells).toEqual(["2行2列"]);
      expect(countPointers()).toBe(0);
    });

    test("手がかりどおりに引くと、本番と同じ赤い四角と壁を引く音を返し、判定を替えて手がかりを消すこと", () => {
      startTrace(0, 4);
      release();

      const violated = screen.getAllByRole("button", {
        name: /決まりに反している/,
      });

      expect(violated).toHaveLength(4);
      expect(listDrawnSounds()).toEqual([["walled"]]);
      expect(screen.getByRole("figure", { name: "4マス" })).toBeDefined();
      expect(listHintedCells()).toEqual([]);
      expect(isResetDisabled()).toBe(false);
    });
  });

  describe("なぞって元の形に戻す手がある例の場合", () => {
    beforeEach(() => {
      renderExample(<TouchableExample example={areaExamples[0]} rule="area" />);
      startTrace(0, 4);
      release();
    });

    test("元の四角を引き直すと、家具を置く音を添え、手がかりを出し直して、元に戻すボタンを消すこと", () => {
      startTrace(0, 5);
      release();

      const hintedCells = listHintedCells();

      expect(hintedCells).toEqual(["1行1列", "2行2列"]);
      expect(listDrawnSounds()).toEqual([["walled"], ["walled", "furnished"]]);
      expect(isResetDisabled()).toBe(true);
    });
  });

  describe("余りなく切り分け終える手を見せる例の場合", () => {
    beforeEach(() => {
      renderExample(
        <TouchableExample example={coverExamples[1]} rule="cover" />,
      );
    });

    test("余りなしの判定に替え、クリア音もクリア演出も返さないこと", () => {
      startTrace(3, 8);
      release();

      const verdict = screen.getByRole("figure", { name: "余りなし" });

      expect(verdict).toBeDefined();
      expect(listDrawnSounds()).toEqual([["walled", "furnished"]]);
      expect(
        vi
          .mocked(playSound)
          .mock.calls.map(([sound]) => getSoundName(sound))
          .filter((name) => name !== "traced"),
      ).toEqual([]);
      expect(
        document.querySelector('[data-clear-part="outer-wall"]'),
      ).toBeNull();
    });
  });

  describe("引くのをやめる手を見せる例の場合", () => {
    beforeEach(() => {
      renderExample(<TouchableExample example={cancelExample} />);
    });

    test("折り返すマスに着くまではそのマスに、着いた後は始めのマスに枠を付けること", () => {
      fireEvent.pointerDown(getBoard(), getCellCenter(0));
      const heading = listHintedCells();
      fireEvent.pointerMove(getBoard(), getCellCenter(5));

      const returning = listHintedCells();

      expect([heading, returning]).toEqual([["2行3列"], ["1行1列"]]);
    });

    test("始めのマスまで戻って離すと、四角を変えず、手がかりを出し直すこと", () => {
      startTrace(0, 5);
      fireEvent.pointerMove(getBoard(), getCellCenter(0));
      release();

      const hintedCells = listHintedCells();

      expect(hintedCells).toEqual(["1行1列", "2行3列"]);
      expect(listDrawnSounds()).toEqual([]);
      expect(isResetDisabled()).toBe(true);
    });
  });

  const touchLockCases = [
    ["なぞる手", areaExamples[0], ["0", "4"]],
    ["引くのをやめる手", cancelExample, ["0", "5"]],
    ["押す手", removeExample, []],
  ] as const;

  test.each(touchLockCases)(
    "%s の例で、指のスクロールを止めるマスを、なぞり始めるマスと行き先だけにすること",
    (_, example, expected) => {
      renderExample(<TouchableExample example={example} />);

      const lockedCells = Array.from(
        document.querySelectorAll("[data-touch-lock-cell]"),
        (lock) => lock.getAttribute("data-touch-lock-cell"),
      );

      expect(lockedCells).toEqual(expected);
    },
  );

  describe("押す手を見せる操作の例の場合", () => {
    beforeEach(() => {
      renderExample(<TouchableExample example={removeExample} />);
    });

    test("手がかりのマスを押すと、四角を消して消しゴムの音を鳴らすこと", () => {
      fireEvent.pointerDown(getBoard(), getCellCenter(1));
      release();

      const sounds = vi
        .mocked(playSound)
        .mock.calls.map(([sound]) => getSoundName(sound));

      expect(sounds).toEqual(["erased"]);
      expect(screen.queryByRole("button", { name: /の四角/ })).toBeNull();
      expect(listHintedCells()).toEqual([]);
    });
  });

  describe("引いている間に遊び方の層で Esc を押した場合", () => {
    const selections = createHowToPlayExampleSelections();

    beforeEach(() => {
      renderExample(
        <HowToPlayExampleSelectionsContext value={selections}>
          <TouchableExample example={areaExamples[0]} rule="area" />
        </HowToPlayExampleSelectionsContext>,
      );
      startTrace(0, 4);
    });

    test("引くのをやめたと層に答え、四角を変えないこと", () => {
      let cancelled = false;
      act(() => {
        cancelled = selections.cancelAll();
      });

      expect(cancelled).toBe(true);
      expect(document.querySelector("[data-draft]")).toBeNull();
      expect(screen.getByRole("figure", { name: "6マス" })).toBeDefined();
    });
  });
});
