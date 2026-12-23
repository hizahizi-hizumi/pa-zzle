import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  changeFormOperationExample,
  eraseOperationExample,
  goalFigure,
  incompleteOperationExample,
  type KotobaAteHowToPlayExample,
  markRuleExample,
  repeatedWordRuleExample,
  replaceOperationExample,
  submitOperationExample,
  typeOperationExample,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import { TouchableExample } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/TouchableExample";
import {
  playLayeredSound,
  playSound,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

const loadKotobaAteAcceptedWords = vi.hoisted(() => vi.fn());

vi.mock("@/games/kotoba-ate/problem/accepted-words-loader", () => ({
  loadKotobaAteAcceptedWords,
}));

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
}));

function readSoundName(sound: SoundEffect): string | undefined {
  return sound.url.match(/([\w-]+)\.flac/)?.[1];
}

async function renderExample(
  example: KotobaAteHowToPlayExample,
): Promise<void> {
  // 辞書を読み終えるまで待つ。
  await act(async () => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={example} />
      </HowToPlayExamplePanel>,
    );
  });
}

function pressKey(name: string | RegExp): void {
  fireEvent.click(screen.getByRole("button", { name }));
}

function readWord(rowName = "1回目"): (string | undefined)[] {
  return screen
    .getAllByRole("img", { name: new RegExp(`^${rowName} `) })
    .map((flap) => flap.getAttribute("aria-label")?.split(" ")[2]);
}

function readHintTarget(): string | null {
  const hint = document.querySelector("[data-how-to-play-press-hint]");
  const key =
    hint?.closest("button") ?? hint?.parentElement?.querySelector("button");
  return key ? (key.getAttribute("aria-label") ?? key.textContent) : null;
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
    has: (word: string) => word === goalFigure.problem.answer,
  });
  vi.mocked(playSound).mockClear();
  vi.mocked(playLayeredSound).mockClear();
});

afterEach(cleanup);

describe("TouchableExample", () => {
  describe("言葉を決定する例の場合", () => {
    beforeEach(() => renderExample(markRuleExample));

    test("最初は色を付けず、「決定」を手がかりで示すこと", () => {
      const word = readWord();

      expect(word).toEqual(["こ", "し", "ょ", "う"]);
      expect(readHintTarget()).toBe("決定");
      expect(getResetButton().disabled).toBe(true);
    });

    test("「決定」を押すと、本番の判定で色を付けて音を鳴らし、手がかりを消すこと", () => {
      pressKey("決定");

      const word = readWord();

      expect(word).toEqual([
        "こ、入っていない",
        "し、場所が違う",
        "ょ、入っていない",
        "う、場所も合っている",
      ]);
      expect(playLayeredSound).toHaveBeenCalledOnce();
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
      await renderExample(replaceOperationExample);
      pressKey("決定");
    });

    test("本番の知らせと音を返し、「消す」を手がかりで示すこと", () => {
      const notice = screen.getByRole("status", { name: "お知らせ" });

      expect(notice.textContent).toBe("辞書に無い言葉");
      expect(readSoundName(vi.mocked(playSound).mock.calls[0]![0])).toBe(
        "rejected",
      );
      expect(readHintTarget()).toBe("消す");
    });

    test("「消す」を押すと、最後の文字だけが消えること", () => {
      pressKey("消す");

      const word = readWord();

      expect(word).toEqual(["は", "な", "れ", "空き"]);
      expect(readHintTarget()).toBe("て");
    });

    test("「゛゜小」を押すと、最後の文字の形だけが変わること", () => {
      pressKey("゛゜小");

      const word = readWord();

      expect(word).toEqual(["は", "な", "れ", "だ"]);
    });

    test("手がかりの順に押すと、最後の文字だけを直した後、次の文字で1文字目から入れ直すこと", () => {
      pressKey("消す");
      pressKey(/^て/);
      const fixed = readWord();
      pressKey("決定");
      const hintAfterRejected = readHintTarget();
      pressKey("な");

      const word = readWord();

      expect(fixed).toEqual(["は", "な", "れ", "て"]);
      expect(hintAfterRejected).toBe("な");
      expect(word).toEqual(["な", "空き", "空き", "空き"]);
      expect(readHintTarget()).toBeNull();
    });

    test("次の文字を押すと、新しい言葉の1文字目になること", () => {
      pressKey("な");

      const word = readWord();

      expect(word).toEqual(["な", "空き", "空き", "空き"]);
    });
  });

  describe("文字を入れる例の場合", () => {
    beforeEach(() => renderExample(typeOperationExample));

    test("手がかりの順に押すと、左から順に4文字まで入り、5文字目は本番の知らせで弾くこと", () => {
      for (const kana of "のみもの") {
        pressKey(kana);
      }
      const hintAfterFull = readHintTarget();
      pressKey("の");

      const notice = screen.getByRole("status", { name: "お知らせ" });

      expect(readWord()).toEqual(["の", "み", "も", "の"]);
      expect(hintAfterFull).toBe("の");
      expect(notice.textContent).toBe("もう4文字入っている");
      expect(readHintTarget()).toBeNull();
    });

    test("指でスクロールを始めたキーの文字は、入れないこと", () => {
      const key = screen.getByRole("button", { name: "の" });
      fireEvent.pointerDown(key, { pointerId: 1, pointerType: "touch" });
      fireEvent.pointerCancel(key, { pointerId: 1, pointerType: "touch" });

      const word = readWord();

      expect(word).toEqual(["空き", "空き", "空き", "空き"]);
      expect(playSound).not.toHaveBeenCalled();
    });

    test("例に出していない言葉の色を、キーに付けないこと", () => {
      const names = screen
        .queryAllByRole("button", { name: /、/ })
        .map((key) => key.getAttribute("aria-label"));

      expect(names).toEqual([]);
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

    test("最後の文字が消えること", () => {
      pressKey("消す");

      const word = readWord();

      expect(word).toEqual(["か", "た", "こ", "空き"]);
    });
  });

  describe("4文字に足りない例の場合", () => {
    beforeEach(() => renderExample(incompleteOperationExample));

    test("「決定」を押すと、本番の知らせで弾くこと", () => {
      pressKey("決定");

      const notice = screen.getByRole("status", { name: "お知らせ" });

      expect(notice.textContent).toBe("4文字に足りない");
      expect(readWord()).toEqual(["か", "た", "こ", "空き"]);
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

  describe("すべてのキーがある例の場合", () => {
    beforeEach(() => renderExample(submitOperationExample));

    test("答えを入れると、本番と同じに表記を見せ、クリアの音は鳴らさないこと", () => {
      for (let count = 0; count < 4; count += 1) {
        pressKey("消す");
      }
      for (const name of ["し", "ん", "こ", "゛゜小", /^う/, "決定"]) {
        pressKey(name);
      }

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
