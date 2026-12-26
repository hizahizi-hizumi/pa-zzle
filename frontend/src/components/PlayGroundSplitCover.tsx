import { useLayoutEffect, useRef } from "react";

import { PLAY_GROUND_SPLIT_ATTRIBUTE } from "@/components/PlayGroundOverlay";

/** 背景を覆う面を塗った盤で、背景の斜めの塗り分けを面の上へ続ける。塗り分けの無い遊び方の図では何も描かない。 */
export function PlayGroundSplitCover() {
  const coverRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const cover = coverRef.current;
    const split = cover
      ?.closest("[data-play-scene]")
      ?.querySelector(`[${PLAY_GROUND_SPLIT_ATTRIBUTE}]`);
    if (!cover || !split) {
      return;
    }
    const { style } = cover;
    function align(target: HTMLElement, source: Element): void {
      const from = source.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      style.backgroundImage = getComputedStyle(source).backgroundImage;
      style.backgroundSize = `${from.width}px ${from.height}px`;
      style.backgroundPosition = `${from.left - to.left}px ${from.top - to.top}px`;
    }
    align(cover, split);
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => align(cover, split));
    observer.observe(split);
    observer.observe(cover);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={coverRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 bg-no-repeat"
    />
  );
}
