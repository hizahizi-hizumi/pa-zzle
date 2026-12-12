import { cleanup, render, screen } from "@testing-library/react";
import { GameResultMetrics } from "@/components/GameResultScreen/GameResultMetrics";
import type { GameResultMetric } from "@/components/game-result-contract";
import {
  createElapsedTimeMetric,
  createMoveCountMetric,
} from "@/components/game-result-metrics";

afterEach(cleanup);

describe("GameResultMetrics の静かな表示", () => {
  let container: HTMLElement;

  beforeEach(() => {
    ({ container } = render(
      <GameResultMetrics
        improvements={[]}
        metrics={[
          {
            label: "時間",
            value: "06:25",
            comparison: {
              basis: "referenceTime",
              trend: "better",
              display: "8分35秒短い",
            },
          },
          { label: "ミス", value: "1回" },
          { label: "待った", value: "2回" },
        ]}
      />,
    ));
  });

  test("成績の種類を個別のアイコンに依存せず文字で示すこと", () => {
    const labels = ["時間", "ミス", "待った"].map((label) =>
      screen.getByText(label),
    );

    expect(labels).toHaveLength(3);
    expect(container.querySelectorAll("dt svg")).toHaveLength(0);
    expect(
      container.querySelectorAll(".result-metric-comparison svg"),
    ).toHaveLength(1);
  });
});

const comparisonCases: {
  metric: GameResultMetric;
  description: string;
  display: string;
  trend: string;
}[] = [
  {
    metric: {
      label: "時間",
      value: "06:25",
      comparison: {
        basis: "referenceTime",
        trend: "better",
        display: "8分35秒短い",
      },
    },
    description: "基準時間より8分35秒短い",
    display: "基準比 8分35秒短い",
    trend: "better",
  },
  {
    metric: {
      label: "手数",
      value: "16手",
      comparison: { basis: "minimumMoves", trend: "worse", display: "2手多い" },
    },
    description: "最短手数より2手多い",
    display: "最短比 2手多い",
    trend: "worse",
  },
  {
    metric: {
      label: "手数",
      value: "14手",
      comparison: { basis: "minimumMoves", trend: "same", display: "同じ" },
    },
    description: "最短手数と同じ",
    display: "最短比 同じ",
    trend: "same",
  },
];

describe.each(comparisonCases)(
  "比較指標の表示: $description",
  ({ metric, description, display, trend }) => {
    beforeEach(() => {
      render(<GameResultMetrics metrics={[metric]} improvements={[]} />);
    });

    test("比較の意味を文字として失わずに数値とアイコンで表すこと", () => {
      const comparison = screen.getByLabelText(description);

      expect(comparison.textContent).toBe(display);
      expect(comparison.querySelector("svg")).toBeTruthy();
    });

    test("向きの印を、値の大小ではなく良し悪しで選ぶこと", () => {
      const comparison = screen.getByLabelText(description);

      expect(comparison.getAttribute("data-trend")).toBe(trend);
    });
  },
);

describe("異なる問題の基準で自己ベストを更新した場合", () => {
  const updatedTime = {
    improvements: [
      {
        id: "time-delta-ms",
        label: "基準時間との差",
        previous: "+00:15",
        current: "+00:10",
        improvement: "5秒短い",
      },
    ],
  };
  const updatedMoves = {
    improvements: [
      {
        id: "move-delta",
        label: "最短手数との差",
        previous: "+4",
        current: "+2",
        improvement: "2手少ない",
      },
    ],
  };
  const displayCases = [
    {
      metric: createElapsedTimeMetric({
        elapsedMs: 70_000,
        timeDeltaMs: 10_000,
      }),
      feedback: updatedTime,
      actual: "01:10",
      comparison: "基準比 10秒長い",
      improvement: "このレベルの自己ベスト比（基準比で）5秒短い",
    },
    {
      metric: createMoveCountMetric({ moveCount: 30, moveDelta: 2 }),
      feedback: updatedMoves,
      actual: "30手",
      comparison: "最短比 2手多い",
      improvement: "このレベルの自己ベスト比（最短比で）2手少ない",
    },
  ];

  describe.each(displayCases)(
    "基準との差の自己ベスト更新: $actual",
    ({ metric, feedback, actual, comparison, improvement }) => {
      let container: HTMLElement;

      beforeEach(() => {
        const improvements = feedback.improvements;
        ({ container } = render(
          <GameResultMetrics metrics={[metric]} improvements={improvements} />,
        ));
      });

      test("実測値が増えても基準との差の更新を別の尺度として示すこと", () => {
        const recordedImprovement = container.querySelector(
          ".result-metric-best",
        );

        expect(screen.getByText(actual)).toBeTruthy();
        expect(
          container.querySelector(".result-metric-comparison")?.textContent,
        ).toBe(comparison);
        expect(recordedImprovement?.textContent).toBe(improvement);
      });
    },
  );
});

describe("記録と結果指標のID対応", () => {
  const improvement = [
    {
      id: "mistake-count",
      label: "ミス",
      previous: "3回",
      current: "2回",
      improvement: "1回少ない",
    },
  ];
  const cases = [
    { metrics: [{ label: "ミス", value: "2回" }], matched: false },
    {
      metrics: [
        { label: "ミス", value: "2回", recordMetricId: "mistake-count" },
      ],
      matched: true,
    },
  ];

  describe.each(cases)("指標IDの指定: $matched", ({ metrics, matched }) => {
    let container: HTMLElement;

    beforeEach(() => {
      ({ container } = render(
        <GameResultMetrics metrics={metrics} improvements={improvement} />,
      ));
    });

    test("ラベルが同じでも指標IDが対応するときだけ更新を表示すること", () => {
      const displayed = Boolean(container.querySelector(".result-metric-best"));

      expect(displayed).toBe(matched);
    });
  });
});

describe("基準との差と自己ベストとの差の向きの印", () => {
  const trendCases = [
    { trend: "better", timeDeltaMs: -97_000, delta: "3秒短い" },
    { trend: "worse", timeDeltaMs: 8_000, delta: "8秒長い" },
    { trend: "same", timeDeltaMs: 0, delta: "同じ" },
  ] as const;

  describe.each(trendCases)("向き: $trend", ({ trend, timeDeltaMs, delta }) => {
    let container: HTMLElement;

    beforeEach(() => {
      ({ container } = render(
        <GameResultMetrics
          metrics={[
            createElapsedTimeMetric({ elapsedMs: 60_000, timeDeltaMs }),
          ]}
          improvements={[]}
          comparisons={[
            {
              id: "time-delta-ms",
              label: "基準時間との差",
              previous: "+00:00",
              current: "+00:00",
              delta,
              trend,
            },
          ]}
        />,
      ));
    });

    test("同じ向きなら、どちらの行も同じ印を使うこと", () => {
      const reference = container.querySelector(".result-metric-comparison");
      const best = container.querySelector(".result-metric-best-gap");

      expect(reference?.getAttribute("data-trend")).toBe(trend);
      expect(reference?.querySelector("svg")?.getAttribute("class")).toBe(
        best?.querySelector("svg")?.getAttribute("class"),
      );
    });
  });
});
