import { type CSSProperties, useLayoutEffect, useRef } from "react";

import { createPictogram } from "@/components/GamePictogram/pictogram-material";

export type GamePictogramSource = {
  svg: string;
  groundDesign: { pictogramColor: string; lineColor: string };
};

type GamePictogramProps = {
  source: GamePictogramSource;
};

/** 板は描かない。板も要るときは `GamePictogramPlate` を使う。 */
export function GamePictogram({
  source: { svg, groundDesign },
}: GamePictogramProps) {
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
      style={
        { "--pictogram-accent": groundDesign.pictogramColor } as CSSProperties
      }
      aria-hidden="true"
    />
  );
}
