import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { SOLITAIRE_SLOT_GAP_PX } from "@/games/solitaire/ui/board/board-geometry";

const FALLBACK_CARD_WIDTH_PX = 44;

type FigureCardWidthProps = {
  children: (cardWidth: number, areaWidth: number | null) => ReactNode;
};

export function FigureCardWidth({ children }: FigureCardWidthProps) {
  const probeRef = useRef<HTMLSpanElement>(null);
  const areaProbeRef = useRef<HTMLSpanElement>(null);
  const [cardWidth, setCardWidth] = useState(FALLBACK_CARD_WIDTH_PX);
  const [areaWidth, setAreaWidth] = useState<number | null>(null);

  // 盤面APIは幅を数値で受けるのでCSSの幅を不可視要素で測り、初回描画前に反映する。
  useLayoutEffect(() => {
    const probe = probeRef.current;
    const areaProbe = areaProbeRef.current;
    if (probe === null || areaProbe === null) {
      return;
    }
    function measure() {
      const width = Math.floor(probe!.getBoundingClientRect().width);
      if (width > 0) {
        setCardWidth(width);
      }
      const area = areaProbe!.getBoundingClientRect().width;
      setAreaWidth(area > 0 ? area : null);
    }
    measure();
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(probe);
    observer.observe(areaProbe);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <span
        ref={probeRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute h-0 w-(--solitaire-figure-card)"
      />
      <span
        ref={areaProbeRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute h-0 w-[100cqw]"
      />
      <div
        className="contents"
        style={
          {
            "--how-to-play-unit": `${cardWidth}px`,
            "--how-to-play-unit-gap": `${SOLITAIRE_SLOT_GAP_PX}px`,
          } as CSSProperties
        }
      >
        {children(cardWidth, areaWidth)}
      </div>
    </>
  );
}
