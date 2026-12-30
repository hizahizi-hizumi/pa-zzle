import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { STATE_MARK_DELAY_MS } from "@/games/loop-puzzle/ui/board/state-mark-timing";
import type { LoopPuzzleExampleRule } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/example-board";
import {
  clueExamples,
  type LoopPuzzleHowToPlayExample,
  loopExamples,
  pathExamples,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { TouchableRuleExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/TouchableRuleExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(playSound).mockClear();
});

function renderExample(
  rule: LoopPuzzleExampleRule,
  example: LoopPuzzleHowToPlayExample,
) {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableRuleExample example={example} rule={rule} />
    </HowToPlayExamplePanel>,
  );
}

/** 点に合わせたフォーカスから、その向きの辺を押す。 */
function pressEdge(dotName: RegExp, arrowKey: string) {
  const dot = screen.getByRole("button", { name: dotName });
  fireEvent.focus(dot);
  fireEvent.keyDown(dot, { key: arrowKey, shiftKey: true });
}

function settleMarks() {
  act(() => vi.advanceTimersByTime(STATE_MARK_DELAY_MS));
}

/** 例に添えた言葉のうち、今見せているもの。 */
function readCaption(): string {
  let caption = "";
  screen.getByRole("figure", {
    name: (name) => {
      caption = name;
      return true;
    },
  });
  return caption;
}

function countHints(): number {
  return document.querySelectorAll("[data-how-to-play-press-hint]").length;
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: /元に戻す/ });
}

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

describe("TouchableRuleExample", () => {
  test.each([
    ["clue", clueExamples[0], "数字どおり・線は2本", 1],
    ["clue", clueExamples[1], "数字より多い・線は2本", 0],
    ["path", pathExamples[0], "ひとつながり", 1],
    ["path", pathExamples[1], "途中・行き止まり", 1],
    ["loop", loopExamples[0], "輪が1つ", 0],
    ["loop", loopExamples[1], "輪が2つ", 1],
  ] as const)(
    "%s の例を、触る前から判定と手がかりを付けて見せること",
    (rule, example, expected, hintCount) => {
      renderExample(rule, example);

      const caption = readCaption();
      const hints = countHints();

      expect(caption).toContain(expected);
      expect(hints).toBe(hintCount);
      expect(getResetButton().disabled).toBe(true);
    },
  );

  describe("手がかりの辺を押した場合", () => {
    beforeEach(() => {
      renderExample("clue", clueExamples[0]);
      pressEdge(/^1行2列の点/, "ArrowDown");
    });

    test("数字が赤くなるのを待ってから、判定を替えること", () => {
      const before = readCaption();
      settleMarks();
      const after = readCaption();

      expect(before).toContain("数字どおり");
      expect(after).toContain("数字より多い・線は3本");
    });

    test("本番の線の音を鳴らし、手がかりを消すこと", () => {
      const sounds = listPlayedSounds();
      const hints = countHints();

      expect(sounds).toEqual(["line-drawn"]);
      expect(hints).toBe(0);
    });

    test("元に戻すと、判定と手がかりも最初の姿に戻ること", () => {
      settleMarks();
      fireEvent.click(getResetButton());

      const caption = readCaption();
      const hints = countHints();

      expect(caption).toContain("数字どおり・線は2本");
      expect(hints).toBe(1);
    });

    test("数字に、本番と同じ赤い印を付けること", () => {
      const clue = document.querySelector("[data-clue-state]");

      expect(clue?.getAttribute("data-clue-state")).toBe("over");
    });
  });

  describe("ひとつながりの例で枝分かれを作った場合", () => {
    beforeEach(() => {
      renderExample("path", pathExamples[0]);
      pressEdge(/^1行2列の点/, "ArrowDown");
      settleMarks();
    });

    test("判定を替え、枝分かれした点に本番と同じ赤い印を付けること", () => {
      const branchingDots = Array.from(
        document.querySelectorAll("[data-branching]"),
        (dot) => dot.getAttribute("data-branching"),
      );

      expect(readCaption()).toContain("枝分かれ");
      expect(branchingDots).toEqual(["1", "4"]);
    });
  });

  describe("行き止まりの例で輪を1つにした場合", () => {
    beforeEach(() => {
      renderExample("path", pathExamples[1]);
      pressEdge(/^2行2列の点/, "ArrowRight");
      settleMarks();
    });

    test("判定を替え、クリアの音を鳴らさないこと", () => {
      const sounds = listPlayedSounds();

      expect(readCaption()).toContain("ひとつながり");
      expect(sounds).toEqual(["line-drawn"]);
    });
  });

  describe("輪が2つの例で、2つの輪が向き合う線が×になっている場合", () => {
    beforeEach(() => {
      const [, example] = loopExamples;
      renderExample("loop", {
        ...example,
        edgeStates: example.edgeStates.with(2, "cross"),
      });
    });

    test("×が何の印かを添えること", () => {
      const caption = readCaption();

      expect(caption).toContain("途中・×は線を引かない印");
    });
  });

  describe("輪が1つの例で枝分かれを作った場合", () => {
    beforeEach(() => {
      renderExample("loop", loopExamples[0]);
      pressEdge(/^2行1列の点/, "ArrowRight");
      settleMarks();
    });

    test("別のルールのわけを添えること", () => {
      const caption = readCaption();

      expect(caption).toContain("途中・枝分かれした線");
    });
  });
});
