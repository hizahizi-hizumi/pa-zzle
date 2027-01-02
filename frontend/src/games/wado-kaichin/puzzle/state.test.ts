import {
  emptyWadoKaichinState,
  placeWadoKaichinKanji,
} from "@/games/wado-kaichin/puzzle/state";

describe("placeWadoKaichinKanji", () => {
  const placed = { center: "断" };

  test.each([
    ["空いた穴", emptyWadoKaichinState],
    ["別の漢字の入った穴", placed],
  ])("%sに、漢字を入れること", (_, state) => {
    const next = placeWadoKaichinKanji(state, "定");

    expect(next).toEqual({ center: "定" });
  });

  test("もう入っている漢字を入れても、同じ状態を返すこと", () => {
    const next = placeWadoKaichinKanji(placed, "断");

    expect(next).toBe(placed);
  });
});
