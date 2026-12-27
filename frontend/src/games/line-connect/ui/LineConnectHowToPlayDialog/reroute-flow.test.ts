import { rerouteFlows } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import { playLineConnectRerouteFlow } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/reroute-flow";

describe("playLineConnectRerouteFlow", () => {
  test.each([
    ["同じ道筋でつなぎ直す流れは、数えない", rerouteFlows.same, [0, 0, 0]],
    [
      "別の道筋でつなぎ直す流れは、つないだ操作で1回数える",
      rerouteFlows.different,
      [0, 0, 1],
    ],
    [
      "待ったで消してから別の道筋でつなぐ流れも、つないだ操作で1回数える",
      rerouteFlows.undo,
      [0, 0, 1],
    ],
  ])("%sこと", (_, flow, expected) => {
    const { frames, rerouteCount } = playLineConnectRerouteFlow(flow);

    expect(frames.map(({ addedReroutes }) => addedReroutes)).toEqual(expected);
    expect(rerouteCount).toBe(expected.reduce((sum, count) => sum + count, 0));
  });

  test.each([
    [
      "同じ道筋",
      rerouteFlows.same,
      [
        [0, 1, 3],
        [3, 1],
        [0, 1, 3],
      ],
    ],
    [
      "別の道筋",
      rerouteFlows.different,
      [
        [0, 1, 3],
        [3, 1],
        [0, 2, 3],
      ],
    ],
    [
      "待ったで消してから別の道筋",
      rerouteFlows.undo,
      [[0, 1, 3], [], [0, 2, 3]],
    ],
  ])(
    "%sでつなぐ流れは、つないだ姿・線が途切れた姿・つなぎ直した姿の順に見せること",
    (_, flow, expected) => {
      const { frames } = playLineConnectRerouteFlow(flow);

      expect(frames.map(({ drawing }) => drawing.lines[0]!.flat())).toEqual(
        expected,
      );
    },
  );
});
