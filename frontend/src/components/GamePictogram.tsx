import { useLayoutEffect, useRef } from "react";

import { createPictogram } from "@/components/GamePictogram/pictogram-material";

type GamePictogramProps = {
  svg: string;
};

/** 板は描かない。板も要るときは `GamePictogramPlate` を使う。 */
export function GamePictogram({ svg }: GamePictogramProps) {
  const containerRef = useRef<HTMLSpanElement>(null);

  // 描いた最初の描画から絵が見えるよう、描画の前に入れる。
  useLayoutEffect(() => {
    const container = containerRef.current;
    container?.replaceChildren(createPictogram(svg));
    return () => container?.replaceChildren();
  }, [svg]);

  return (
    <span
      ref={containerRef}
      className="block size-full [&>svg]:block [&>svg]:size-full"
      aria-hidden="true"
    />
  );
}
