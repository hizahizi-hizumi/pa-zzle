import { useLayoutEffect, useRef } from "react";

export function useAnimationFrame(draw: () => void) {
  const drawRef = useRef(draw);
  useLayoutEffect(() => {
    drawRef.current = draw;
  });

  useLayoutEffect(() => {
    let frame = 0;
    function tick() {
      drawRef.current();
      frame = requestAnimationFrame(tick);
    }
    tick();
    return () => cancelAnimationFrame(frame);
  }, []);
}
