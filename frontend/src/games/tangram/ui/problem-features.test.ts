import { formatTangramProblemFeatures } from "@/games/tangram/ui/problem-features";

describe("formatTangramProblemFeatures", () => {
  test("影の角の数を、単位を付けて示すこと", () => {
    const features = formatTangramProblemFeatures({ cornerCount: 11 });

    expect(features).toEqual([{ label: "影の角", value: "11か所" }]);
  });
});
