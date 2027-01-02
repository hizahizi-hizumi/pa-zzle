import { formatTangramProblemFeatures } from "@/games/tangram/ui/problem-features";

describe("formatTangramProblemFeatures", () => {
  test("影の角ととがった角の数を、0でも単位を付けて示すこと", () => {
    const features = formatTangramProblemFeatures({
      cornerCount: 11,
      sharpCornerCount: 0,
    });

    expect(features).toEqual([
      { label: "影の角", value: "11か所" },
      { label: "とがった角", value: "0か所" },
    ]);
  });
});
