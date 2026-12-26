import { type RefObject, useLayoutEffect, useState } from "react";

type ElementSize = { width: number; height: number };

/** 描く前に測るので、仮の寸法では描かれない。測れない間は null を返す。 */
export function useElementSize(
  ref: RefObject<HTMLElement | null>,
): ElementSize | null {
  const [size, setSize] = useState<ElementSize | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    function measure(measured: HTMLElement) {
      const { clientWidth: width, clientHeight: height } = measured;
      setSize((current) =>
        width === 0 || height === 0
          ? null
          : current?.width === width && current.height === height
            ? current
            : { width, height },
      );
    }
    measure(element);
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => measure(element));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return size;
}
