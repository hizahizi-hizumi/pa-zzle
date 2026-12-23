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
      "別の道筋を待ったで戻す流れは、つないだ操作の1回が残る",
      rerouteFlows.undo,
      [0, 1, 0],
    ],
  ])("%sこと", (_, flow, expected) => {
    const { frames, rerouteCount } = playLineConnectRerouteFlow(flow);

    expect(frames.map(({ addedReroutes }) => addedReroutes)).toEqual(expected);
    expect(rerouteCount).toBe(expected.reduce((sum, count) => sum + count, 0));
  });

  test("別の道筋を待ったで戻した姿は、始まりの姿と同じ線であること", () => {
    const { frames } = playLineConnectRerouteFlow(rerouteFlows.undo);

    expect(frames.at(-1)?.drawing.lines).toEqual(frames[0]?.drawing.lines);
  });
});
