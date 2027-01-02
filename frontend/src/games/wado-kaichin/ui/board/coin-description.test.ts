import { describeWadoKaichinCoin } from "@/games/wado-kaichin/ui/board/coin-description";

const surroundings = { left: "人", top: "学", right: "命", bottom: "物" };

describe("describeWadoKaichinCoin", () => {
  test.each([
    ["何も入れていない", null, [], "真ん中は空き"],
    ["熟語が無い", "石", [], "真ん中に石。熟語は無い"],
    [
      "一部だけ熟語になった",
      "生",
      ["left", "right"],
      "真ん中に生。熟語は人生、生命",
    ],
  ] as const)(
    "%s硬貨の、まわりの漢字と真ん中の様子を言うこと",
    (_, center, matchedPlaces, expected) => {
      const description = describeWadoKaichinCoin(
        surroundings,
        center,
        matchedPlaces,
      );

      expect(description).toBe(`左に人、上に学、右に命、下に物。${expected}`);
    },
  );
});
