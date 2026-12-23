/** 今の位置から、`endTime`（`Date.now()` の時刻）に終わる速さへ変える。遅くはしない。 */
export function fastForwardAnimation(
  animation: Animation,
  endTime: number,
): void {
  const { duration } = animation.effect?.getTiming() ?? {};
  if (typeof duration !== "number") return;
  const remainingMs = Math.max(1, endTime - Date.now());
  animation.playbackRate = Math.max(
    1,
    (duration - Number(animation.currentTime ?? 0)) / remainingMs,
  );
}
