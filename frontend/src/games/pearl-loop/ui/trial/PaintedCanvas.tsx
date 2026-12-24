import { useLayoutEffect, useRef } from "react";

import type { PaintSize } from "@/games/pearl-loop/ui/trial/paint";

type PaintedCanvasProps = {
  paint: (context: CanvasRenderingContext2D, size: PaintSize) => void;
};

const MAX_PIXEL_RATIO = 2;

/** 親の大きさいっぱいに、大きさが変わったときだけ描き直す絵。`paint` は、描く中身が変わるまで同じ関数を渡す。 */
export function PaintedCanvas({ paint }: PaintedCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null || typeof ResizeObserver === "undefined") {
      return;
    }
    const target = canvas;
    let painted = "";

    function repaint() {
      const width = target.clientWidth;
      const height = target.clientHeight;
      if (width === 0 || height === 0 || painted === `${width}x${height}`) {
        return;
      }
      const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
      target.width = Math.round(width * ratio);
      target.height = Math.round(height * ratio);
      const context = target.getContext("2d");
      if (context === null) {
        return;
      }
      painted = `${width}x${height}`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      paint(context, { width, height });
    }

    repaint();
    const observer = new ResizeObserver(repaint);
    observer.observe(target);
    return () => observer.disconnect();
  }, [paint]);

  return <canvas ref={canvasRef} className="block size-full" />;
}
