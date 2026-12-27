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

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(playSound).mockClear();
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

const conflictLabels = ["映り合わない", "映り合う"] as const;
const clueLabels = ["数字どおり", "数字より多い"] as const;

describe("TouchableRuleExample", () => {
  describe("映り合わないルールのできる形の場合", () => {
    beforeEach(() => {
      render(
        <HowToPlayExamplePanel resettable>
          <TouchableRuleExample figure={conflictExamples[0]} rule="conflict" />
        </HowToPlayExamplePanel>,
      );
    });

    test("触る前は ✓ 映り合わない を添え、押す所に手がかりを1つ示し、元に戻せないこと", () => {
      const verdict = readVerdict(conflictLabels);

      expect(verdict).toBe("映り合わない");
      expect(countPressHints()).toBe(1);
      expect(isResetDisabled()).toBe(true);
    });

    test("手がかりの床を押すと、カメラを置いて本番と同じ音を鳴らし、手がかりを消すこと", () => {
      press(/^3行1列/);

      const sounds = listPlayedSounds();

      expect(
        screen.getByRole("button", { name: /^3行1列 カメラ/ }),
      ).toBeDefined();
      expect(sounds).toEqual(["bulb-lit"]);
      expect(countPressHints()).toBe(0);
      expect(isResetDisabled()).toBe(false);
    });

    test("置いたカメラが映り合うと、赤くなるのを待ってから ✕ 映り合う に替えること", () => {
      press(/^3行1列/);
      const beforeDelay = readVerdict(conflictLabels);
      act(() => {
        vi.advanceTimersByTime(VIOLATION_MARK_DELAY_MS);
      });

      const afterDelay = readVerdict(conflictLabels);

      expect([beforeDelay, afterDelay]).toEqual(["映り合わない", "映り合う"]);
      expect(readViolatedCells()).toEqual(["1行1列", "3行1列"]);
    });

    test("壁を押しても、変えず音も鳴らさないこと", () => {
      press(/^1行2列/);

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([]);
      expect(isResetDisabled()).toBe(true);
    });

    describe("映り合うカメラを置いた後の場合", () => {
      beforeEach(() => {
        press(/^3行1列/);
      });

      test("元に戻すと、最初の姿と判定と手がかりに戻ること", () => {
        fireEvent.click(screen.getByRole("button", { name: "例を元に戻す" }));

        const verdict = readVerdict(conflictLabels);

        expect(verdict).toBe("映り合わない");
        expect(
          screen.getByRole("button", { name: /^3行1列 空白/ }),
        ).toBeDefined();
        expect(countPressHints()).toBe(1);
      });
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

    test("触る前は数字の壁を赤くし、薄くしないこと", () => {
      const marks = readClueMarks();

      expect(marks).toEqual({ violated: true, exact: false });
    });

    test("手がかりのカメラを押すと印に変わり、数字が薄くなるのを待ってから ✓ 数字どおり に替えること", () => {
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

    test("カメラどうしが映り合うと、判定の下にそのわけを添えること", () => {
      press(/^1行1列/);
      act(() => {
        vi.advanceTimersByTime(VIOLATION_MARK_DELAY_MS);
      });

      const reason = screen.queryByText("映り合うカメラ");

      expect(reason).not.toBeNull();
    });
  });

  describe("判定の無い視界の届き方の例の場合", () => {
    beforeEach(() => {
      render(
        <HowToPlayExamplePanel resettable>
          <TouchableRuleExample figure={lightingExample} />
        </HowToPlayExamplePanel>,
      );
    });

    test("判定の言葉を添えず、押すと置いたカメラが床を映すこと", () => {
      press(/^1行4列/);

      const lit = screen.getByRole("button", { name: /^2行4列/ });

      expect(screen.queryByText(/映り合わない|映り合う$/)).toBeNull();
      expect(lit.getAttribute("aria-label")).toContain("映っている");
    });

    test("触って映り合うカメラを作ったときだけ、例の下にそのわけを出すこと", () => {
      const before = screen.queryByRole("figure", { name: "映り合うカメラ" });
      press(/^3行1列/);
      act(() => {
        vi.advanceTimersByTime(VIOLATION_MARK_DELAY_MS);
      });

      const after = screen.queryByRole("figure", { name: "映り合うカメラ" });

      expect([before, after !== null]).toEqual([null, true]);
    });
  });
});
