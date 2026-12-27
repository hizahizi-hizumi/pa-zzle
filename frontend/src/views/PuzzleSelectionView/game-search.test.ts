import { searchGames } from "@/views/PuzzleSelectionView/game-search";

const games = [
  {
    id: "water-sort",
    name: "ウォーターソート",
    searchWords: ["水", "15パズル"],
  },
  { id: "tsume-shogi", name: "詰将棋", searchWords: ["つめしょうぎ"] },
  { id: "packing-puzzle", name: "詰め込みパズル" },
];

describe("searchGames", () => {
  const cases = [
    ["名前の一部", "ソート", ["water-sort"]],
    ["ひらがなで打ったカタカナの名前", "うぉーたー", ["water-sort"]],
    ["漢字の名前の読み", "つめしょ", ["tsume-shogi"]],
    ["名前に無い、題材の言葉", "水", ["water-sort"]],
    ["変換の途中で後ろに残ったローマ字", "そーt", ["water-sort"]],
    ["数字の後ろに残ったローマ字", "15p", ["water-sort"]],
    ["漢字の後ろに残ったローマ字", "詰k", ["tsume-shogi", "packing-puzzle"]],
    ["全角の数字", "１５", ["water-sort"]],
    ["前後の空白", " 詰 ", ["tsume-shogi", "packing-puzzle"]],
    ["どれにも無い言葉", "ぞう", []],
  ] as const;

  test.each(cases)(
    "%sで当たるゲームを、並びのまま返すこと",
    (_, text, expected) => {
      const found = searchGames(games, text);

      expect(found?.map(({ id }) => id)).toEqual(expected);
    },
  );

  const emptyCases = [
    ["空白", " 　"],
    ["かなになる前の、打ちかけのローマ字", "ｋｙ"],
  ] as const;

  describe.each(emptyCases)("%sだけを渡した場合", (_, text) => {
    test("探していないものとして null を返すこと", () => {
      const found = searchGames(games, text);

      expect(found).toBeNull();
    });
  });
});
