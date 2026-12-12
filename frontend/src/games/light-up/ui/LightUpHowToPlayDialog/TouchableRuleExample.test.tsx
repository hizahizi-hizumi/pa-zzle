import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { VIOLATION_MARK_DELAY_MS } from "@/games/light-up/ui/board/violation-mark-timing";
import {
  clueExamples,
  conflictExamples,
  lightingExample,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { TouchableRuleExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/TouchableRuleExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

/** 動かした要素を記録する、Web Animations API の動き。 */
const animate = vi.fn();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  animate.mockClear();
  Element.prototype.animate = animate as unknown as Element["animate"];
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(playSound).mockClear();
  Reflect.deleteProperty(Element.prototype, "animate");
});

function readVerdict(labels: readonly string[]): string | null {
  return (
    labels.find(
      (label) =>
        screen.queryByRole("figure", { name: new RegExp(`^${label}`) }) !==
        null,
    ) ?? null
  );
}

function press(name: RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function countPressHints(): number {
  return document.querySelectorAll("[data-how-to-play-press-hint]").length;
}

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

/** 違反の印を付けたマスの位置。 */
function readViolatedCells(): string[] {
  return screen
    .getAllByRole("button")
    .filter((cell) => cell.hasAttribute("data-violated"))
    .map((cell) => cell.getAttribute("aria-label")?.split(" ")[0] ?? "");
}

function readClueMarks() {
  const clue = screen.getByRole("button", { name: /数字/ });
  return {
    violated: clue.hasAttribute("data-violated"),
    exact: clue.hasAttribute("data-exact"),
  };
}

function isResetDisabled(): boolean {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  }).disabled;
}

const conflictLabels = ["照らし合わない", "照らし合う"] as const;
const clueLabels = ["数字どおり", "数字より多い"] as const;

describe("TouchableRuleExample", () => {
  describe("照らし合わないルールのできる形の場合", () => {
    beforeEach(() => {
      render(
        <HowToPlayExamplePanel resettable>
          <TouchableRuleExample figure={conflictExamples[0]} rule="conflict" />
        </HowToPlayExamplePanel>,
      );
    });

    test("触る前は ✓ 照らし合わない を添え、押す所に手がかりを1つ示し、元に戻せないこと", () => {
      const verdict = readVerdict(conflictLabels);

      expect(verdict).toBe("照らし合わない");
      expect(countPressHints()).toBe(1);
      expect(isResetDisabled()).toBe(true);
    });

    test("手がかりの床を押すと、電球を置いて本番と同じ音を鳴らし、手がかりを消すこと", () => {
      press(/^3行1列/);

      const sounds = listPlayedSounds();

      expect(
        screen.getByRole("button", { name: /^3行1列 電球/ }),
      ).toBeDefined();
      expect(sounds).toEqual(["bulb-lit"]);
      expect(countPressHints()).toBe(0);
      expect(isResetDisabled()).toBe(false);
    });

    test("置いた電球が照らし合うと、盤面がその場で赤くするのと同時に ✕ 照らし合う に替えること", () => {
      press(/^3行1列/);

      const verdict = readVerdict(conflictLabels);

      expect(verdict).toBe("照らし合う");
      expect(readViolatedCells()).toEqual(["1行1列", "3行1列"]);
    });

    test("照らし合う電球を作った後に描き直しても、置いた電球のふくらむ動きを流し直さないこと", () => {
      press(/^3行1列/);
      act(() => {
        vi.advanceTimersByTime(VIOLATION_MARK_DELAY_MS);
      });

      const bulbAnimations = animate.mock.contexts.filter(
        (element) =>
          element instanceof Element && element.matches("[data-bulb]"),
      );

      expect(bulbAnimations).toHaveLength(1);
    });

    test("元に戻すと、最初の姿と判定と手がかりに戻ること", () => {
      press(/^3行1列/);
      act(() => {
        vi.advanceTimersByTime(VIOLATION_MARK_DELAY_MS);
      });
      fireEvent.click(screen.getByRole("button", { name: "例を元に戻す" }));

      const verdict = readVerdict(conflictLabels);

      expect(verdict).toBe("照らし合わない");
      expect(
        screen.getByRole("button", { name: /^3行1列 空白/ }),
      ).toBeDefined();
      expect(countPressHints()).toBe(1);
    });

    test("柱を押しても、変えず音も鳴らさないこと", () => {
      press(/^1行2列/);

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([]);
      expect(isResetDisabled()).toBe(true);
    });
  });

  describe("数字のルールのできない形の場合", () => {
    beforeEach(() => {
      render(
        <HowToPlayExamplePanel resettable>
          <TouchableRuleExample figure={clueExamples[1]} rule="clue" />
        </HowToPlayExamplePanel>,
      );
    });

    test("触る前は ✕ 数字より多い を添えること", () => {
      const verdict = readVerdict(clueLabels);

      expect(verdict).toBe("数字より多い");
    });

    test("触る前は数字の柱を赤くし、薄くしないこと", () => {
      const marks = readClueMarks();

      expect(marks).toEqual({ violated: true, exact: false });
    });

    test("手がかりの電球を押すと印に変わり、数字が薄くなるのを待ってから ✓ 数字どおり に替えること", () => {
      press(/^1行2列/);
      const beforeDelay = readVerdict(clueLabels);
      act(() => {
        vi.advanceTimersByTime(VIOLATION_MARK_DELAY_MS);
      });

      const afterDelay = readVerdict(clueLabels);

      expect(listPlayedSounds()).toEqual(["mark-placed"]);
      expect(readClueMarks()).toEqual({ violated: false, exact: true });
      expect([beforeDelay, afterDelay]).toEqual(["数字より多い", "数字どおり"]);
    });
  });

  describe("数字のルールの例で別のルールに反した場合", () => {
    beforeEach(() => {
      render(
        <HowToPlayExamplePanel resettable>
          <TouchableRuleExample figure={clueExamples[0]} rule="clue" />
        </HowToPlayExamplePanel>,
      );
    });

    test("電球どうしが照らし合うと、判定の下にそのわけを添えること", () => {
      press(/^1行1列/);
      act(() => {
        vi.advanceTimersByTime(VIOLATION_MARK_DELAY_MS);
      });

      const reason = screen.queryByText("照らし合う電球");

      expect(reason).not.toBeNull();
    });
  });

  describe("判定の無い光の届き方の例の場合", () => {
    beforeEach(() => {
      render(
        <HowToPlayExamplePanel resettable>
          <TouchableRuleExample figure={lightingExample} />
        </HowToPlayExamplePanel>,
      );
    });

    test("判定の言葉を添えず、押すと置いた電球の光で床を照らすこと", () => {
      press(/^1行4列/);

      const lit = screen.getByRole("button", { name: /^2行4列/ });

      expect(screen.queryByText(/照らし合わない|照らし合う$/)).toBeNull();
      expect(lit.getAttribute("aria-label")).toContain("照らされている");
    });

    test("触って照らし合う電球を作ったときだけ、例の下にそのわけを出すこと", () => {
      const before = screen.queryByRole("figure", { name: "照らし合う電球" });
      press(/^3行1列/);

      const after = screen.queryByRole("figure", { name: "照らし合う電球" });

      expect([before, after !== null]).toEqual([null, true]);
    });
  });
});
