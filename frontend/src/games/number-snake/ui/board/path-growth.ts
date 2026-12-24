/** 描く前の端に、破線の頭が細く見えないための余り。 */
const HIDDEN_OFFSET = 1.02;

/** `pathLength={1}` の道を、始まりから（`backward` は終わりから）描き進める。 */
export function getPathGrowthKeyframes(
  direction: "forward" | "backward",
): Keyframe[] {
  // 破線の間は、次の破線が道の中に入らない長さにする。
  return [
    {
      strokeDasharray: "1 2",
      strokeDashoffset:
        direction === "forward" ? HIDDEN_OFFSET : -HIDDEN_OFFSET,
    },
    { strokeDasharray: "1 2", strokeDashoffset: 0 },
  ];
}
