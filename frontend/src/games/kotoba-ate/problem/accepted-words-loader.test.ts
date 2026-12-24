import { encodeKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words";
import {
  _private,
  loadKotobaAteAcceptedWords,
} from "@/games/kotoba-ate/problem/accepted-words-loader";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";

const word = "か".repeat(KOTOBA_ATE_WORD_LENGTH);

describe("loadKotobaAteAcceptedWords", () => {
  const fetchWords = vi.fn<(url: string) => Promise<Response>>();

  beforeEach(() => {
    _private.resetAcceptedWordsLoading();
    fetchWords.mockReset();
    fetchWords.mockImplementation(
      async () => new Response(encodeKotobaAteAcceptedWords([word])),
    );
    vi.stubGlobal("fetch", fetchWords);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("続けて求めても1度だけ読み込むこと", async () => {
    const [first, second] = await Promise.all([
      loadKotobaAteAcceptedWords(KOTOBA_ATE_WORD_LENGTH),
      loadKotobaAteAcceptedWords(KOTOBA_ATE_WORD_LENGTH),
    ]);

    expect(first.has(word)).toBe(true);
    expect(second).toBe(first);
    expect(fetchWords).toHaveBeenCalledTimes(1);
  });

  test("求めた長さの言葉だけを読み込むこと", async () => {
    const longWord = "か".repeat(7);
    fetchWords.mockResolvedValueOnce(
      new Response(encodeKotobaAteAcceptedWords([longWord])),
    );

    const words = await loadKotobaAteAcceptedWords(7);

    expect(words.has(longWord)).toBe(true);
    expect(fetchWords.mock.calls).toEqual([
      [expect.stringContaining("accepted-words-7")],
    ]);
  });

  describe("1度目の読み込みに失敗した場合", () => {
    beforeEach(async () => {
      fetchWords.mockResolvedValueOnce(new Response("", { status: 503 }));
      await loadKotobaAteAcceptedWords(KOTOBA_ATE_WORD_LENGTH).catch(
        () => undefined,
      );
    });

    test("もう1度求めると読み込み直すこと", async () => {
      const words = await loadKotobaAteAcceptedWords(KOTOBA_ATE_WORD_LENGTH);

      expect(words.has(word)).toBe(true);
    });
  });
});
