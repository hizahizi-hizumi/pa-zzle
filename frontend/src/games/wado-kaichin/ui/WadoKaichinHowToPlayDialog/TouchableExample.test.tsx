import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import dictionaryJson from "@/games/wado-kaichin/problem/dictionary.json";
import { wadoKaichinDictionaryFile } from "@/games/wado-kaichin/problem/dictionary-file";
import {
  eraseOperationExample,
  missingWordRuleExample,
  okuriganaOperationExample,
  placeOperationExample,
  type WadoKaichinHowToPlayExample,
} from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/example-definitions";
import { TouchableExample } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/TouchableExample";
import { WordsVerdict } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/WordsVerdict";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

wadoKaichinDictionaryFile.store(dictionaryJson);

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  playSound: vi.fn(),
}));

function readSoundName(sound: SoundEffect): string | undefined {
  return sound.url.match(/([\w-]+)\.flac/)?.[1];
}

function renderExample(example: WadoKaichinHowToPlayExample): void {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableExample
        example={example}
        renderCaption={(words) => <WordsVerdict words={words} />}
      />
    </HowToPlayExamplePanel>,
  );
}

function pressKey(name: string): void {
  fireEvent.click(screen.getByRole("button", { name }));
}

function readHintTarget(): string | null {
  const button = document
    .querySelector("[data-how-to-play-press-hint]")
    ?.closest("button");
  return button?.getAttribute("aria-label") ?? button?.textContent ?? null;
}

function readCoin(): string | null {
  return screen.getByRole("img").getAttribute("aria-label");
}

function readVerdict(): string | null {
  return (
    document.querySelector(
      '[data-how-to-play-caption-layer][aria-hidden="false"]',
    )?.textContent ?? null
  );
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
    hidden: true,
  });
}

beforeEach(() => {
  vi.mocked(playSound).mockClear();
});

afterEach(cleanup);

describe("TouchableExample", () => {
  describe("熟語が足りない例の場合", () => {
    beforeEach(() => renderExample(missingWordRuleExample));

    test("始めは、できている熟語の数を判定に出し、次に押す漢字を手がかりで示すこと", () => {
      const verdict = readVerdict();

      expect(verdict).toBe("熟語は1つ");
      expect(readHintTarget()).toBe("生");
      expect(getResetButton().disabled).toBe(true);
    });

    test("手がかりの漢字を押すと、判定を替え、クリアの音は鳴らさず、手がかりを消して押せなくすること", () => {
      pressKey("生");
      const verdict = readVerdict();
      const candidates = within(
        screen.getByRole("group", { name: "候補の漢字" }),
      ).getAllByRole<HTMLButtonElement>("button");

      expect(verdict).toBe("4つとも熟語");
      expect(
        vi.mocked(playSound).mock.calls.map(([sound]) => readSoundName(sound)),
      ).toEqual(["kanji-settled"]);
      expect(readHintTarget()).toBeNull();
      expect(candidates.every(({ disabled }) => disabled)).toBe(true);
    });

    test("1つも熟語にならない漢字を押すと、熟語は無いと判定すること", () => {
      pressKey("活");
      const verdict = readVerdict();

      expect(verdict).toBe("熟語は無い");
    });

    test("元に戻すと、始めの漢字と手がかりに戻ること", () => {
      pressKey("生");
      fireEvent.click(getResetButton());
      const coin = readCoin();

      expect(coin).toContain("真ん中に大");
      expect(readHintTarget()).toBe("生");
      expect(getResetButton().disabled).toBe(true);
    });
  });

  test("読みから入れる例で、行・文字・漢字の順に手がかりを移し、本番と同じ音を鳴らすこと", () => {
    renderExample(placeOperationExample);
    const pressed = Array.from({ length: 3 }, () => {
      const name = readHintTarget();
      pressKey(name ?? "");
      return name;
    });
    const coin = readCoin();

    expect(pressed).toEqual(["な行", "な", "名"]);
    expect(coin).toContain("熟語は人名、学名、名物");
    expect(
      vi.mocked(playSound).mock.calls.map(([sound]) => readSoundName(sound)),
    ).toEqual(["kanji-settled", "word-made", "word-made", "word-made"]);
  });

  describe("文字の行だけを選んだ場合", () => {
    beforeEach(() => {
      renderExample(placeOperationExample);
      pressKey("な行");
    });

    test("元に戻すボタンを押せるようにし、戻すと、始めの行と手がかりに戻すこと", () => {
      const resettable = !getResetButton().disabled;
      fireEvent.click(getResetButton());
      const firstRow = screen.getByRole("button", { name: "あ行" });

      expect(resettable).toBe(true);
      expect(firstRow.getAttribute("aria-pressed")).toBe("true");
      expect(readHintTarget()).toBe("な行");
    });
  });

  test("文字のキーの上から指で画面を送り始めても、文字を打たないこと", () => {
    renderExample(okuriganaOperationExample);
    const key = screen.getByRole("button", { name: "あ" });
    fireEvent.pointerDown(key, { pointerId: 1, pointerType: "touch" });
    fireEvent.pointerCancel(key, { pointerId: 1, pointerType: "touch" });
    const reading = screen.getByRole("status", { name: "読み" }).textContent;

    expect(reading).toBe("うご漢字なし");
  });

  test("違う文字を打ってから消して始めの形に戻すと、手がかりを出し直し、元に戻すボタンを押せなくすること", () => {
    renderExample(okuriganaOperationExample);
    pressKey("あ");
    const hintAfterOther = readHintTarget();
    pressKey("消す");

    expect(hintAfterOther).toBeNull();
    expect(readHintTarget()).toBe("か行");
    expect(getResetButton().disabled).toBe(true);
  });

  test("読みだけを見せる例では、硬貨を出さず、漢字を押すと選んだ印だけを付けること", () => {
    renderExample(okuriganaOperationExample);
    pressKey("か行");
    pressKey("く");
    pressKey("動");
    const coin = screen.queryByRole("img");
    const kanji = screen.getByRole("button", { name: "動" });

    expect(coin).toBeNull();
    expect(kanji.getAttribute("aria-pressed")).toBe("true");
  });

  test("消す例で、消しゴムのボタンを押すと、「漢字なし」が消えて漢字が並ぶこと", () => {
    renderExample(eraseOperationExample);
    const before = screen.getByRole("status", { name: "読み" }).textContent;
    pressKey(readHintTarget() ?? "");
    const after = screen.getByRole("status", { name: "読み" }).textContent;

    expect([before, after]).toEqual(["いぬぬ漢字なし", "いぬ"]);
  });
});
