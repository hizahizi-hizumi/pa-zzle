import type { CSSProperties, ReactNode, Ref } from "react";

import type { TubeGeometry } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";
import { cn } from "@/lib/utils";

type TubeFigureProps = {
  geometry: TubeGeometry;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<SVGSVGElement>;
  children: ReactNode;
};

/** 試験管の箱いっぱいに、試験管の寸法の座標で描く。 */
export function TubeFigure({
  geometry,
  className,
  style,
  ref,
  children,
}: TubeFigureProps) {
  return (
    <svg
      ref={ref}
      viewBox={geometry.viewBox}
      preserveAspectRatio="none"
      className={cn("absolute inset-0 size-full overflow-visible", className)}
      style={style}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}
