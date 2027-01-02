import { createWadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import {
  createWadoKaichinSession,
  getWadoKaichinSessionResult,
  placeWadoKaichinSessionKanji,
  type WadoKaichinSession,
} from "@/games/wado-kaichin/session/session";

const dictionary = createWadoKaichinDictionary({
  words: ["決定断", "限定", "定住着"],
  readings: [],
});
const startedAt = 1_000;
const placedAt = 31_000;

const initial = createWadoKaichinSession(
  { surroundings: { left: "決", top: "限", right: "住", bottom: "着" } },
  startedAt,
);

function placeAll(
  session: WadoKaichinSession,
  kanjiList: readonly string[],
): WadoKaichinSession {
  return kanjiList.reduce(
    (current, kanji) =>
      placeWadoKaichinSessionKanji(current, kanji, dictionary, placedAt),
    session,
  );
}

const cleared = placeAll(initial, ["断", "定"]);

describe("placeWadoKaichinSessionKanji", () => {
  test("4つとも熟語になる漢字を入れると、その時刻でクリアにすること", () => {
    const session = placeAll(initial, ["定"]);

    expect(session).toMatchObject({
      status: "cleared",
      clearedAt: placedAt,
      puzzleState: { center: "定" },
      mismatchedKanji: [],
    });
  });

  test.each([
    ["1つだけ熟語になる漢字", ["断"], "断", ["断"]],
    ["別の漢字に入れ替えた", ["断", "石"], "石", ["断", "石"]],
    ["前に入れた漢字へ戻した", ["断", "石", "断"], "断", ["断", "石"]],
    ["まわりと同じ漢字", ["決"], "決", ["決"]],
  ])(
    "%s では、真ん中の漢字を替え、合わなかった漢字を1つずつ残してプレイを続けること",
    (_, kanjiList, center, mismatchedKanji) => {
      const session = placeAll(initial, kanjiList);

      expect(session).toEqual({
        ...initial,
        puzzleState: { center },
        mismatchedKanji,
      });
    },
  );

  test("もう入っている漢字は受け付けないこと", () => {
    const placed = placeAll(initial, ["断"]);
    const again = placeAll(placed, ["断"]);

    expect(again).toBe(placed);
  });

  test("クリア後の漢字は受け付けないこと", () => {
    const again = placeAll(cleared, ["断"]);

    expect(again).toBe(cleared);
  });
});

describe("getWadoKaichinSessionResult", () => {
  test("クリア時刻までの時間と、合わなかった漢字の数を返すこと", () => {
    const result = getWadoKaichinSessionResult(cleared);

    expect(result).toEqual({ elapsedMs: 30_000, mismatchedKanjiCount: 1 });
  });

  test("クリア前には null を返すこと", () => {
    const result = getWadoKaichinSessionResult(initial);

    expect(result).toBeNull();
  });
});
