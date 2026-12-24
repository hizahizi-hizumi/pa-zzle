import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  carriedKanaOperationExample,
  changeFormOperationExample,
  chooseSlotOperationExample,
  eraseOperationExample,
  fixOperationExample,
  goalFigure,
  type KotobaAteHowToPlayExample,
  markRuleExample,
  repeatedWordRuleExample,
  replaceOperationExample,
  submitOperationExample,
  typeOperationExample,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import { TouchableExample } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/TouchableExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

const REPLY_MS = 3_000;
const answerExample: KotobaAteHowToPlayExample = {
  ...submitOperationExample,
  draft: submitOperationExample.problem.answer,
};

const loadKotobaAteAcceptedWords = vi.hoisted(() => vi.fn());

vi.mock("@/games/kotoba-ate/problem/accepted-words-loader", () => ({
  loadKotobaAteAcceptedWords,
}));

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  playSound: vi.fn(),
}));

function readSoundName(sound: SoundEffect): string | undefined {
  return sound.url.match(/([\w-]+)\.flac/)?.[1];
}

async function renderExample(
  example: KotobaAteHowToPlayExample,
): Promise<HTMLElement> {
  // 辞書を読み終えるまで待つ。
  const { container } = await act(async () =>
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={example} />
      </HowToPlayExamplePanel>,
    ),
  );
  return container;
}

function pressKey(name: string | RegExp): void {
  fireEvent.click(screen.getByRole("button", { name }));
}

/** 決定して、返事が出そろうまで待つ。 */
function submitAndWait(): void {
  pressKey("決定");
  act(() => vi.advanceTimersByTime(REPLY_MS));
}

function readSubmittedWord(): (string | undefined)[] {
  return screen
    .getAllByRole("img", { name: /^1回目 / })
    .map((kana) => kana.getAttribute("aria-label")?.split(" ")[2]);
}

function readWord(): (string | undefined)[] {
  return screen
    .getAllByRole("button", { name: /^[1-4]文字目 / })
    .map((slot) => slot.getAttribute("aria-label")?.split(" ")[1]);
}

function readHintTarget(): string | null {
  const hint = document.querySelector("[data-how-to-play-press-hint]");
  const slot = hint?.closest('button[aria-label*="文字目 "]');
  if (slot) {
    return slot.getAttribute("aria-label");
  }
  const key =
    hint?.closest("button") ??
    hint?.closest(".relative.grid")?.querySelector("button");
  return key ? (key.getAttribute("aria-label") ?? key.textContent) : null;
}

/** 手がかりのとおりに `count` 回押し、押したキーを順に返す。 */
function followHints(count: number): (string | null)[] {
  return Array.from({ length: count }, () => {
    const name = readHintTarget();
    pressKey(name ?? "");
    return name;
  });
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
    hidden: true,
  });
}

beforeEach(() => {
  loadKotobaAteAcceptedWords.mockReset();
  loadKotobaAteAcceptedWords.mockResolvedValue({
    has: (word: string) =>
      [goalFigure.problem.answer, "はなれる", "だんごう"].includes(word),
  });
  vi.mocked(playSound).mockClear();
});

afterEach(cleanup);

describe("TouchableExample", () => {
  describe("言葉を決定する例の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      return renderExample(markRuleExample);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("最初は印を付けず、「決定」を手がかりで示すこと", () => {
      const word = readWord();

      expect(word).toEqual(["こ", "し", "ょ", "う"]);
      expect(readHintTarget()).toBe("決定");
      expect(getResetButton().disabled).toBe(true);
    });

    test("「決定」を押すと、本番の判定で文字ごとに印と音を返し、手がかりを消すこと", () => {
      submitAndWait();

      const word = readSubmittedWord();

      expect(word).toEqual([
        "こ、入っていない",
        "し、場所が違う",
        "ょ、入っていない",
        "う、場所も合っている",
      ]);
      expect(
        vi.mocked(playSound).mock.calls.map(([sound]) => readSoundName(sound)),
      ).toEqual([
        "revealed-absent",
        "revealed-elsewhere",
        "revealed-absent",
        "revealed-exact",
      ]);
      expect(readHintTarget()).toBeNull();
      expect(getResetButton().disabled).toBe(false);
    });

    test("決まった言葉を決定するだけなので、辞書を読まないこと", () => {
      expect(loadKotobaAteAcceptedWords).not.toHaveBeenCalled();
    });

    test("元に戻すと、最初の形と手がかりに戻ること", () => {
      pressKey("決定");
      fireEvent.click(getResetButton());

      const word = readWord();

      expect(word).toEqual(["こ", "し", "ょ", "う"]);
      expect(readHintTarget()).toBe("決定");
      expect(getResetButton().disabled).toBe(true);
    });
  });

  describe("辞書に無い言葉の例の場合", () => {
    beforeEach(async () => {
      await renderExample(fixOperationExample);
      pressKey("決定");
    });

    test("本番の知らせと音を返し、直す文字を手がかりで示すこと", () => {
      const notice = screen.getByRole("status", { name: "お知らせ" });

      expect(notice.textContent).toBe("辞書に無い言葉");
      expect(readSoundName(vi.mocked(playSound).mock.calls[0]![0])).toBe(
        "rejected",
      );
      expect(readHintTarget()).toBe("4文字目 た");
    });

    test("「消す」を押すと、最後に入れた文字だけが消えること", () => {
      pressKey("消す");

      const word = readWord();

      expect(word).toEqual(["は", "な", "れ", "空き"]);
    });

    test("「゛゜小」を押すと、最後に入れた文字の形だけが変わること", () => {
      pressKey("゛゜小");

      const word = readWord();

      expect(word).toEqual(["は", "な", "れ", "だ"]);
    });

    test("手がかりの順に押すと、直した言葉を決定できること", () => {
      const keys = followHints(4);

      const word = readSubmittedWord().map((kana) => kana?.[0]);

      expect(keys).toEqual(["4文字目 た", "ら行", "る", "決定"]);
      expect(word).toEqual(["は", "な", "れ", "る"]);
      expect(screen.queryByText("辞書に無い言葉")).toBeNull();
      expect(readHintTarget()).toBeNull();
    });
  });

  describe("断られた言葉を入れ直す例の場合", () => {
    beforeEach(async () => {
      await renderExample(replaceOperationExample);
      pressKey("決定");
    });

    test("行を選んだだけでは言葉を消さず、次の文字を押すと新しい言葉の1文字目になること", () => {
      const row = followHints(1);
      const afterRow = readWord();
      const kana = followHints(1);

      const word = readWord();

      expect([...row, ...kana]).toEqual(["な行", "な"]);
      expect(afterRow).toEqual(["は", "な", "れ", "た"]);
      expect(word).toEqual(["な", "空き", "空き", "空き"]);
      expect(readHintTarget()).toBeNull();
    });
  });

  describe("言葉とキーに結果が出る例の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      return renderExample(submitOperationExample);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("「決定」を押すと、初めから見えているキーの中の文字に結果が出ること", () => {
      const key = screen.getByRole("button", { name: /^こ/ });
      const nameBefore = key.getAttribute("aria-label");
      submitAndWait();

      const nameAfter = key.getAttribute("aria-label");

      expect(nameBefore).toBe("こ");
      expect(nameAfter).toBe("こ。ご、場所も合っている");
    });

    describe("決定した言葉への返事の途中の場合", () => {
      beforeEach(() => pressKey("決定"));

      test("もう一度「決定」を押すと、断らずに残りの返事をすぐに見せること", () => {
        pressKey("決定");

        const word = readSubmittedWord();
        const notice = screen.getByRole("status", { name: "お知らせ" });

        expect(word[2]).toBe("ご、場所も合っている");
        expect(notice.textContent).not.toContain("足りない");
      });
    });
  });

  describe("当たりの言葉と外れの言葉を、それぞれ決定した直後の場合", () => {
    let submitKeys: HTMLElement[];

    beforeEach(async () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const areas = [
        await renderExample(answerExample),
        await renderExample(submitOperationExample),
      ];
      submitKeys = areas.map((area) =>
        within(area).getByRole("button", { name: "決定" }),
      );
      for (const key of submitKeys) {
        fireEvent.click(key);
      }
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("返事の途中の「決定」の見え方が同じであること", () => {
      const [appearanceOfAnswer, appearanceOfMiss] = submitKeys.map(
        ({ className }) => className,
      );

      expect(appearanceOfAnswer).toBe(appearanceOfMiss);
    });
  });

  describe("辞書を読み終える前に行を選んだ場合", () => {
    let finishLoading: () => void;

    beforeEach(async () => {
      const loading = Promise.withResolvers<{ has: () => boolean }>();
      finishLoading = () => loading.resolve({ has: () => true });
      loadKotobaAteAcceptedWords.mockReturnValue(loading.promise);
      await renderExample(typeOperationExample);
      pressKey("な行");
    });

    test("読み終えた後も、例を元に戻せるままにすること", async () => {
      await act(async () => finishLoading());

      const { disabled } = getResetButton();

      expect(disabled).toBe(false);
    });
  });

  describe("文字を入れる例の場合", () => {
    beforeEach(() => renderExample(typeOperationExample));

    test("手がかりの順に押すと、左から順に4文字まで入り、5文字目は本番の知らせで弾くこと", () => {
      const keys = followHints(8);

      const notice = screen.getByRole("status", { name: "お知らせ" });

      expect(keys).toEqual([
        ...["な行", "の", "ま行", "み", "も", "な行", "の"],
        "の",
      ]);
      expect(readWord()).toEqual(["の", "み", "も", "の"]);
      expect(notice.textContent).toBe("もう4文字入っている");
      expect(readHintTarget()).toBeNull();
    });

    test("行を選ぶだけでも、元に戻せること", () => {
      pressKey("な行");
      const changed = !getResetButton().disabled;
      fireEvent.click(getResetButton());

      const selected = screen.getByRole("button", { pressed: true });

      expect(changed).toBe(true);
      expect(selected.getAttribute("aria-label")).toBe("あ行");
    });

    test("指でスクロールを始めた行は、選ばないこと", () => {
      const row = screen.getByRole("button", { name: "な行" });
      fireEvent.pointerDown(row, { pointerId: 1, pointerType: "touch" });
      fireEvent.pointerCancel(row, { pointerId: 1, pointerType: "touch" });

      const selected = row.getAttribute("aria-pressed");

      expect(selected).toBe("false");
    });

    test("指でスクロールを始めたキーの文字は、入れないこと", () => {
      pressKey("な行");
      const key = screen.getByRole("button", { name: "の" });
      fireEvent.pointerDown(key, { pointerId: 1, pointerType: "touch" });
      fireEvent.pointerCancel(key, { pointerId: 1, pointerType: "touch" });

      const word = readWord();

      expect(word).toEqual(["空き", "空き", "空き", "空き"]);
      expect(playSound).not.toHaveBeenCalled();
    });
  });

  describe("広い画面で、文字を入れる例の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn((query: string) => ({
          matches: query.includes("orientation"),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        })),
      );
      return renderExample(typeOperationExample);
    });

    afterEach(() => vi.unstubAllGlobals());

    test("行を挟まず、文字だけを手がかりで示すこと", () => {
      const keys = followHints(5);

      expect(keys).toEqual([..."のみものの"]);
      expect(readHintTarget()).toBeNull();
    });
  });

  describe("文字の形を変える例の場合", () => {
    beforeEach(() => renderExample(changeFormOperationExample));

    test("手がかりのとおり2回押すと、「は」が「ぱ」になること", () => {
      pressKey("゛゜小");
      pressKey("゛゜小");

      const word = readWord();

      expect(word).toEqual(["か", "っ", "ぱ", "空き"]);
      expect(readHintTarget()).toBeNull();
    });
  });

  describe("文字を消す例の場合", () => {
    beforeEach(() => renderExample(eraseOperationExample));

    test("最後に入れた文字が消えること", () => {
      pressKey("消す");

      const word = readWord();

      expect(word).toEqual(["し", "ん", "ゆ", "空き"]);
    });
  });

  describe("場所を選ぶ例の場合", () => {
    beforeEach(() => renderExample(chooseSlotOperationExample));

    test("手がかりの順に押すと、選んだ文字だけが入れ替わること", () => {
      const pressed = followHints(2);

      expect(pressed).toEqual(["3文字目 ゆ", "こ"]);
      expect(readWord()).toEqual(["し", "ん", "こ", "う、場所も合っている"]);
      expect(readHintTarget()).toBeNull();
    });

    test("場所を選んだだけでも、元に戻せること", () => {
      followHints(1);

      const { disabled } = getResetButton();

      expect(disabled).toBe(false);
    });
  });

  describe("場所も合っている文字の残る例の場合", () => {
    beforeEach(() => renderExample(carriedKanaOperationExample));

    test("手がかりの、場所の決まらない文字を押すと、空いた場所に入ること", () => {
      const before = readWord();
      const pressed = followHints(1);

      const word = readWord();

      expect(before).toEqual(["空き", "空き", "空き", "う、場所も合っている"]);
      expect(pressed).toEqual(["し、答えのどこかに入る"]);
      expect(word).toEqual(["し", "空き", "空き", "う、場所も合っている"]);
      expect(readHintTarget()).toBeNull();
    });
  });

  describe("もう入れた言葉の例の場合", () => {
    beforeEach(() => renderExample(repeatedWordRuleExample));

    test("最初の言葉と同じ言葉を、本番の知らせで弾くこと", () => {
      pressKey("決定");

      const notice = screen.getByRole("status", { name: "お知らせ" });

      expect(notice.textContent).toBe("もう入れた言葉");
    });
  });

  describe("「゛゜小」と「消す」の上から指で送り始めた場合", () => {
    test.each([
      ["゛゜小", changeFormOperationExample],
      ["消す", eraseOperationExample],
    ])("「%s」を押したことにしないこと", async (name, example) => {
      await renderExample(example);
      const before = readWord();
      const key = screen.getByRole("button", { name });
      fireEvent.pointerDown(key, { pointerId: 1, pointerType: "touch" });
      fireEvent.pointerCancel(key, { pointerId: 1, pointerType: "touch" });

      const after = readWord();

      expect(after).toEqual(before);
    });
  });

  describe("答えの言葉を決定する例の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      return renderExample(answerExample);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("決定すると、本番と同じに表記を見せ、クリアの音は鳴らさないこと", () => {
      submitAndWait();

      const spelling = screen.queryByText(goalFigure.answerSpelling);
      const playedSounds = vi
        .mocked(playSound)
        .mock.calls.map(([sound]) => readSoundName(sound));

      expect(spelling).not.toBeNull();
      expect(
        playedSounds.filter((name) => name?.startsWith("cleared")),
      ).toEqual([]);
    });
  });
});
