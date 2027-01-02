import { createLoadableJson, type LoadableJson } from "@/lib/loadable-json";

const json = ["日本", "本日"];

describe("createLoadableJson", () => {
  let fetchJson: ReturnType<typeof vi.fn>;
  let words: LoadableJson<ReadonlySet<string>>;

  beforeEach(() => {
    fetchJson = vi.fn(async () => new Response(JSON.stringify(json)));
    vi.stubGlobal("fetch", fetchJson);
    words = createLoadableJson({
      url: "/words.json",
      name: "word list",
      parse(value) {
        if (!Array.isArray(value)) throw new TypeError("not a word list");
        return new Set(value);
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("読み込む前は、中身を返さずにエラーにすること", () => {
    const act = () => words.get();

    expect(words.isLoaded()).toBe(false);
    expect(act).toThrow("The word list is not loaded");
  });

  test("読み込んだ JSON を、使う形に直して返すこと", async () => {
    await words.load();
    const loaded = words.get();

    expect(loaded).toEqual(new Set(json));
  });

  test("読み込んだ後は読み込み直さないこと", async () => {
    await words.load();
    await words.load();

    expect(fetchJson).toHaveBeenCalledOnce();
  });

  describe("応答が来ない場合", () => {
    beforeEach(() => {
      vi.spyOn(AbortSignal, "timeout").mockReturnValue(
        AbortSignal.abort(new DOMException("timed out", "TimeoutError")),
      );
      fetchJson.mockImplementationOnce(
        (_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            if (init?.signal?.aborted) reject(init.signal.reason);
          }),
      );
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test("待つ上限を過ぎると失敗を返すこと", async () => {
      const act = () => words.load();

      await expect(act).rejects.toThrow("timed out");
    });
  });

  const failures = [
    ["通信が切れた", () => Promise.reject(new TypeError("Failed to fetch"))],
    [
      "サーバーがエラーを返した",
      async () => new Response(null, { status: 503 }),
    ],
    [
      "無くなった URL に index.html が返った",
      async () => new Response("<!doctype html>"),
    ],
    ["使う形に直せない JSON が返った", async () => new Response("{}")],
  ] as const;

  describe.each(failures)("%s場合", (_, fail) => {
    beforeEach(() => {
      fetchJson.mockImplementationOnce(fail);
    });

    test("失敗を返し、次に呼んだときに読み込み直すこと", async () => {
      const firstFailed = await words.load().then(
        () => false,
        () => true,
      );
      const loadedAfterFailure = words.isLoaded();
      await words.load();

      expect(firstFailed).toBe(true);
      expect(loadedAfterFailure).toBe(false);
      expect(fetchJson).toHaveBeenCalledTimes(2);
      expect(words.isLoaded()).toBe(true);
    });
  });
});
