import { formatShuttleParkingProblemFeatures } from "@/games/shuttle-parking/ui/problem-features";

describe("formatShuttleParkingProblemFeatures", () => {
  test("出口の辺の数・待機枠の数・乗客の人数を、この順で示すこと", () => {
    const features = formatShuttleParkingProblemFeatures({
      exitSideCount: 2,
      bayCount: 3,
      passengerCount: 30,
    });

    expect(features).toEqual([
      { label: "出口", value: "2辺" },
      { label: "待機枠", value: "3か所" },
      { label: "乗客", value: "30人" },
    ]);
  });
});
