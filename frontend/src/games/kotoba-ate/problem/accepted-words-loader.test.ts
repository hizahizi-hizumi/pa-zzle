import { encodeKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words";
import {
  _private,
  loadKotobaAteAcceptedWords,
} from "@/games/kotoba-ate/problem/accepted-words-loader";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";

const word = "か".repeat(KOTOBA_ATE_WORD_LENGTH);

describe("loadKotobaAteAcceptedWords", () => {
  const fetchWords = vi.fn<() => Promise<Response>>();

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
      loadKotobaAteAcceptedWords(),
      loadKotobaAteAcceptedWords(),
    ]);

    expect(first.has(word)).toBe(true);
    expect(second).toBe(first);
    expect(fetchWords).toHaveBeenCalledTimes(1);
  });

  describe("1度目の読み込みに失敗した場合", () => {
    beforeEach(async () => {
      fetchWords.mockResolvedValueOnce(new Response("", { status: 503 }));
      await loadKotobaAteAcceptedWords().catch(() => undefined);
    });

    test("もう1度求めると読み込み直すこと", async () => {
      const words = await loadKotobaAteAcceptedWords();

      expect(words.has(word)).toBe(true);
    });
  });
});
