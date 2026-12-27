import { formatShuttleParkingProblemFeatures } from "@/games/shuttle-parking/ui/problem-features";

describe("formatShuttleParkingProblemFeatures", () => {
  test("乗客の人数と、列の色のまとまりの数を、この順で示すこと", () => {
    const features = formatShuttleParkingProblemFeatures({
      passengerCount: 30,
      colorRunCount: 14,
    });

    expect(features).toEqual([
      { label: "乗客", value: "30人" },
      { label: "列の色のまとまり", value: "14個" },
    ]);
  });
});
