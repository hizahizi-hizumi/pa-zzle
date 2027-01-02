import { formatRopeUntangleProblemFeatures } from "@/games/rope-untangle/ui/problem-features";

describe("formatRopeUntangleProblemFeatures", () => {
  const countLabels = [
    { label: "ロープ", value: "7本" },
    { label: "重なり", value: "6か所" },
  ];

  test.each([
    [
      "動かせない端のある問題では、その数も示す",
      2,
      [...countLabels, { label: "動かせない端", value: "2個" }],
    ],
    ["動かせない端の無い問題では、その項目を出さない", 0, countLabels],
  ])("%sこと", (_, pinnedEndCount, expected) => {
    const features = formatRopeUntangleProblemFeatures({
      ropeCount: 7,
      crossingCount: 6,
      pinnedEndCount,
    });

    expect(features).toEqual(expected);
  });
});
