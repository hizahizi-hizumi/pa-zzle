import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { SOLITAIRE_SLOT_GAP_PX } from "@/games/solitaire/ui/board/board-geometry";

/** 測れない環境（テストなど）で使う札の幅。スマートフォンの例の札の幅。 */
const FALLBACK_CARD_WIDTH_PX = 44;

type FigureCardWidthProps = {
  /**
   * 測った札の幅（px）と、置き場所のコンテナの幅（px。測れないときは `null`）で図を描く。コンテナの幅は、盤面の卓の地を
   * 置き場所いっぱいに広げ、文の左右の端にそろえるのに使う。
   */
  children: (cardWidth: number, areaWidth: number | null) => ReactNode;
};

/**
 * 置き場所の `FigureCardSizeScope` が決めた札の幅を測り、その幅で図を描く。盤面の部品は札の幅を数で受けるので、
 * 幅を CSS で決めたまま、場所を取らない見えない物の幅を測って渡す。置き場所のコンテナの幅で決まる大きさも、図を描く所で測る。
 * 描く前に測るので、最初の描画から測った幅で見せる。
 * 測った札の幅と山の間は、共通の部品が読む単位（`--how-to-play-unit`）と単位の間（`--how-to-play-unit-gap`）としても中の図に渡す。
 */
export function FigureCardWidth({ children }: FigureCardWidthProps) {
  const probeRef = useRef<HTMLSpanElement>(null);
  const areaProbeRef = useRef<HTMLSpanElement>(null);
  const [cardWidth, setCardWidth] = useState(FALLBACK_CARD_WIDTH_PX);
  const [areaWidth, setAreaWidth] = useState<number | null>(null);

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
