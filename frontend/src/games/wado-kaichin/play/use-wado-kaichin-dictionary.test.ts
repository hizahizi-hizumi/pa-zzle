import { act, cleanup, renderHook } from "@testing-library/react";
import { useWadoKaichinDictionary } from "@/games/wado-kaichin/play/use-wado-kaichin-dictionary";
import dictionaryJson from "@/games/wado-kaichin/problem/dictionary.json";
import { wadoKaichinDictionaryFile } from "@/games/wado-kaichin/problem/dictionary-file";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useWadoKaichinDictionary", () => {
  test("読み込めないときは、null を返すこと", async () => {
    vi.spyOn(wadoKaichinDictionaryFile, "load").mockRejectedValue(
      new Error("offline"),
    );
    const { result } = await act(async () =>
      renderHook(() => useWadoKaichinDictionary(true)),
    );

    expect(result.current).toBeNull();
  });

  test("開いていない間は、読み込まないこと", () => {
    const load = vi.spyOn(wadoKaichinDictionaryFile, "load");
    renderHook(() => useWadoKaichinDictionary(false));

    expect(load).not.toHaveBeenCalled();
  });

  test("読み込み終えると、本番の一覧を返すこと", async () => {
    vi.spyOn(wadoKaichinDictionaryFile, "load").mockImplementation(async () =>
      wadoKaichinDictionaryFile.store(dictionaryJson),
    );
    const { result } = await act(async () =>
      renderHook(() => useWadoKaichinDictionary(true)),
    );

    expect(result.current?.listKanjiByReading("うごく")).toEqual(["動"]);
  });
});
