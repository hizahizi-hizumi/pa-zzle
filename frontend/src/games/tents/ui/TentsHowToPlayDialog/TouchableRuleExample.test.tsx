import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { STATE_MARK_DELAY_MS } from "@/games/tents/ui/board/state-mark-timing";
import {
  countExamples,
  pairExamples,
  redTreeExamples,
  sharedTentExamples,
  type TentsRuleExample,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { TouchableRuleExample } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableRuleExample";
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

function renderExample(example: TentsRuleExample): void {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableRuleExample example={example} />
    </HowToPlayExamplePanel>,
  );
}

// 見えない判定は読み上げから外れるので、図のアクセシブル名で読む。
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

function press(name: RegExp): void {
  fireEvent.click(screen.getByRole("button", { name }));
}

function waitForMarks(): void {
  act(() => {
    vi.advanceTimersByTime(STATE_MARK_DELAY_MS);
  });
}

function readHintedCells(): string | null {
  return (
    document
      .querySelector("[data-hint-cells]")
      ?.getAttribute("data-hint-cells") ?? null
  );
}

function listPairs(): (string | null)[] {
  return Array.from(document.querySelectorAll("[data-pair]"), (outline) =>
    outline.getAttribute("data-pair"),
  );
}

function listViolatedCells(): (string | undefined)[] {
  return screen
    .getAllByRole("button")
    .filter((cell) => cell.hasAttribute("data-violated"))
    .map((cell) => cell.getAttribute("aria-label")?.split(" ")[0]);
}

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  });
}

describe("TouchableRuleExample", () => {
  describe("木の隣に1つ張った例の場合", () => {
    beforeEach(() => {
      renderExample(pairExamples[0]);
    });

    test("触る前は組になると言い、手がかりを出し、元に戻せず、外の数字を出さないこと", () => {
      const caption = readCaption();

      expect(caption).toBe("組になる");
      expect(readHintedCells()).toBe("5");
      expect(getResetButton().disabled).toBe(true);
      expect(screen.queryAllByRole("img")).toEqual([]);
    });

    test("手がかりを押すと、本番と同じ音でテントを張り、赤くなるのを待ってから組にならないわけを言うこと", () => {
      press(/^2行3列/);
      const beforeDelay = readCaption();
      waitForMarks();

      const afterDelay = readCaption();

      expect([beforeDelay, afterDelay]).toEqual([
        "組になる",
        "組にならない・木1本に2つ以上",
      ]);
      expect(listViolatedCells()).toEqual(["2行1列", "2行3列"]);
      expect(listPlayedSounds()).toEqual(["tent-pitched"]);
      expect(readHintedCells()).toBeNull();
    });

    test("触った後に元に戻すと、最初の姿・判定・手がかりに戻ること", () => {
      press(/^2行3列/);
      waitForMarks();
      fireEvent.click(getResetButton());

      const caption = readCaption();

      expect(caption).toBe("組になる");
      expect(
        screen.getByRole("button", { name: "2行3列 空き地" }),
      ).toBeDefined();
      expect(readHintedCells()).toBe("5");
      expect(getResetButton().disabled).toBe(true);
    });

    test("木を押しても、変えず音も鳴らさないこと", () => {
      press(/^2行2列/);

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([]);
      expect(getResetButton().disabled).toBe(true);
    });
  });

  describe("2本の木の隣にテントがある例の場合", () => {
    beforeEach(() => {
      renderExample(sharedTentExamples[0]);
    });

    test("木とテントの組を囲み、右上のテントがどちらの木と組かを言うこと", () => {
      const caption = readCaption();

      expect(caption).toBe("組になる・右上は左の木と組");
      expect(listPairs()).toEqual(["1-2", "5-8"]);
    });

    test("もう1つのテントを左の木の隣へ移すと、右上のテントが下の木と組に替わること", () => {
      press(/^3行3列/);
      const between = [readCaption(), listPairs().length];
      press(/^1行1列/);

      const caption = readCaption();

      expect(between).toEqual(["途中", 0]);
      expect(caption).toBe("組になる・右上は下の木と組");
      expect(listPairs()).toEqual(["1-0", "5-2"]);
    });
  });

  describe("数字どおりの例の場合", () => {
    beforeEach(() => {
      renderExample(countExamples[0]);
    });

    test("外の数字を行と列の数だけ出すこと", () => {
      const numbers = screen.getAllByRole("img");

      expect(numbers).toHaveLength(6);
    });

    test("数字より多く張ると、赤くなるのを待ってから言葉を替えること", () => {
      press(/^1行3列/);
      const beforeDelay = readCaption();
      waitForMarks();

      const afterDelay = readCaption();

      expect([beforeDelay, afterDelay]).toEqual(["数字どおり", "数字より多い"]);
    });

    test("別の決まりも破ったときは、判定の下でそのわけを言うこと", () => {
      press(/^2行2列/);
      waitForMarks();

      const caption = readCaption();

      expect(caption).toBe("数字より多い・くっついたテント");
    });
  });

  describe("テントが足りない木の例の場合", () => {
    beforeEach(() => {
      renderExample(redTreeExamples[1]);
    });

    test("手がかりどおりに2回押すと、赤い木が無くなり、どの木も組になること", () => {
      const before = [readCaption(), listViolatedCells()];
      press(/^1行3列/);
      const between = [readCaption(), readHintedCells()];
      press(/^2行3列/);

      const after = [readCaption(), listViolatedCells(), readHintedCells()];

      expect(before).toEqual(["テントが足りない", ["3行3列"]]);
      expect(between).toEqual(["途中", "5"]);
      expect(after).toEqual(["組になる", [], null]);
    });
  });
});
