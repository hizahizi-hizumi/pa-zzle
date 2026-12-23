import { formatLineConnectProblemFeatures } from "@/games/line-connect/ui/problem-features";

describe("formatLineConnectProblemFeatures", () => {
  test("盤面を行と列で、線と四隅の丸を数で示すこと", () => {
    const features = formatLineConnectProblemFeatures({
      rows: 8,
      columns: 7,
      lineCount: 6,
      cornerTerminalCount: 1,
    });

    expect(features).toEqual([
      { label: "盤面", value: "8行×7列" },
      { label: "線", value: "6本" },
      { label: "四隅の丸", value: "1個" },
    ]);
  });
});
