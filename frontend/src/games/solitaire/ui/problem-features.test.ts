import { formatSolitaireProblemFeatures } from "@/games/solitaire/ui/problem-features";

describe("formatSolitaireProblemFeatures", () => {
  test("A の手前の札と K の奥の札を、0枚も含めて枚数で示すこと", () => {
    const features = formatSolitaireProblemFeatures({
      cardsInFrontOfAce: 0,
      cardsBehindKing: 7,
    });

    expect(features).toEqual([
      { label: "A の手前の札", value: "0枚" },
      { label: "K の奥の札", value: "7枚" },
    ]);
  });
});
