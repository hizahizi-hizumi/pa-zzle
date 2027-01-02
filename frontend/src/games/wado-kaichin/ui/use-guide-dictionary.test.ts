import { cleanup, renderHook } from "@testing-library/react";
import * as playDictionary from "@/games/wado-kaichin/play/use-wado-kaichin-dictionary";
import dictionaryJson from "@/games/wado-kaichin/problem/dictionary.json";
import { createWadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import { wadoKaichinGuideDictionary } from "@/games/wado-kaichin/tutorial/guide-examples";
import { useGuideDictionary } from "@/games/wado-kaichin/ui/use-guide-dictionary";

const loadedDictionary = createWadoKaichinDictionary(dictionaryJson);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useGuideDictionary", () => {
  test.each([
    ["本番の一覧があれば、それ", loadedDictionary, loadedDictionary, true],
    [
      "本番の一覧が無ければ、代わりの一覧",
      null,
      wadoKaichinGuideDictionary,
      false,
    ],
  ])("%sを使わせること", (_, loaded, dictionary, complete) => {
    vi.spyOn(playDictionary, "useWadoKaichinDictionary").mockReturnValue(
      loaded,
    );
    const { result } = renderHook(() => useGuideDictionary());

    expect(result.current).toEqual({ dictionary, complete });
  });
});
