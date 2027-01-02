import { type RefObject, useLayoutEffect, useState } from "react";

export type BoardArea = { width: number; height: number };

/** 大きさを測れない環境でも、盤と手元を重ねずに置ける広さ。 */
export const UNMEASURED_BOARD_AREA = {
  width: 360,
  height: 540,
} as const satisfies BoardArea;

/** 盤と手元を並べる場所の広さ。場所の大きさが変わるたびに測り直す。 */
export function useBoardArea(ref: RefObject<HTMLElement | null>): BoardArea {
  const [area, setArea] = useState<BoardArea>(UNMEASURED_BOARD_AREA);

  useLayoutEffect(() => {
    const element = ref.current;
    if (element === null) {
      return;
    }
    function measure() {
      const width = element?.clientWidth ?? 0;
      const height = element?.clientHeight ?? 0;
      if (width > 0 && height > 0) {
        setArea((current) =>
          current.width === width && current.height === height
            ? current
            : { width, height },
        );
      }
    }
    measure();
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return area;
}
