import { useEffect, useState } from "react";

/** 動いている間だけ、画面の更新ごとに進む時刻。止まっている間は、最後に進んだ時刻のまま。 */
export function useFrameClock(running: boolean): number {
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!running) {
      return;
    }
    let frame = requestAnimationFrame(function tick() {
      setNow(performance.now());
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [running]);

  return now;
}
