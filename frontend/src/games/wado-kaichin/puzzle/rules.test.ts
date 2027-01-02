import { createWadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import {
  isWadoKaichinSolved,
  joinWadoKaichinWord,
  listWadoKaichinMatchedPlaces,
  wadoKaichinPlaces,
} from "@/games/wado-kaichin/puzzle/rules";

const dictionary = createWadoKaichinDictionary({
  words: ["人生", "学生", "生命物", "命人"],
  readings: [],
});
const surroundings = { left: "人", top: "学", right: "命", bottom: "物" };

describe("listWadoKaichinMatchedPlaces", () => {
  test.each([
    ["4つとも熟語になる", "生", ["left", "top", "right", "bottom"]],
    ["熟語が1つも無い", "石", []],
    ["入れていない", null, []],
    ["左の漢字の前に置くと熟語になるだけの", "命", []],
  ])("%s字の、熟語になる漢字の位置を返すこと", (_, center, expected) => {
    const places = listWadoKaichinMatchedPlaces(
      surroundings,
      center,
      dictionary,
    );

    expect(places).toEqual(expected);
  });
});

describe("joinWadoKaichinWord", () => {
  test.each([
    ["left", "人生"],
    ["top", "学生"],
    ["right", "生命"],
    ["bottom", "生物"],
  ] as const)("%s の漢字と、矢印の向きに並べること", (place, expected) => {
    const word = joinWadoKaichinWord(surroundings, place, "生");

    expect(word).toBe(expected);
  });
});

describe("isWadoKaichinSolved", () => {
  test.each([
    ["4つとも", wadoKaichinPlaces, true],
    ["3つだけ", wadoKaichinPlaces.slice(1), false],
  ])("%s熟語になったときに、解けたかを返すこと", (_, places, expected) => {
    const solved = isWadoKaichinSolved(places);

    expect(solved).toBe(expected);
  });
});
