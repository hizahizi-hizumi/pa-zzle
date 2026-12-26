import { type ComponentProps, useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import { playPartStyles } from "@/components/play-part-styles";

type PlaySelectedRectProps = Omit<
  ComponentProps<"rect">,
  "filter" | "className"
> & {
  /** 画面の1pxが、この図の座標でいくつに当たるか。 */
  unitsPerPixel: number;
};

/** SVG で描く盤の、選んでいるマスの面。CSS の影は SVG の図形に付かないので、フィルターでへこませる。 */
export function PlaySelectedRect({
  unitsPerPixel,
  ...props
}: PlaySelectedRectProps) {
  const filterId = `play-selected-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <>
      <PlayRecessFilter
        id={filterId}
        depth="deep"
        unitsPerPixel={unitsPerPixel}
        rim={false}
      />
      <rect
        filter={`url(#${filterId})`}
        className={playPartStyles.selectedFace}
        {...props}
      />
    </>
  );
}
