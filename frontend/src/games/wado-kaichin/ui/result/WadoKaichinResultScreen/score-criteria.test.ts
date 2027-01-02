import { createWadoKaichinResult } from "@/games/wado-kaichin/play/use-wado-kaichin-play";
import { getWadoKaichinScoreCriteria } from "@/games/wado-kaichin/ui/result/WadoKaichinResultScreen/score-criteria";

describe("getWadoKaichinScoreCriteria", () => {
  const result = createWadoKaichinResult({
    elapsedMs: 40_000,
    mismatchedKanjiCount: 2,
  });

  test("速さの次に、合わなかった字で減る点を示すこと", () => {
    const [speed, accuracy] = getWadoKaichinScoreCriteria(result);

    expect(speed?.label).toBe("速さ");
    expect(accuracy?.description).toBe(
      "20点から、合わなかった字1個につき5点を減らす。同じ字を入れ直しても、1個と数える。",
    );
  });
});
