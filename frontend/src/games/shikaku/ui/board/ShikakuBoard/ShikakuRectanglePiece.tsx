import type { CSSProperties } from "react";

import type { ShikakuRectangleView } from "@/games/shikaku/session/session";
import { cn } from "@/lib/utils";

type ShikakuRectanglePieceProps = {
  view: ShikakuRectangleView;
  boxStyle: CSSProperties;
};

export function ShikakuRectanglePiece({
  view: { rectangle, fitting },
  boxStyle,
}: ShikakuRectanglePieceProps) {
  const { top, left, height, width } = rectangle;
  const name = `${top + 1}行${left + 1}列から${height}行${width}列の四角`;
  return (
    <span
      role="img"
      aria-label={fitting ? name : `${name} 決まりに反しています`}
      data-fitting={fitting}
      className={cn(
        "absolute border-2 border-(--chocolate-groove)",
        fitting ? "bg-(--chocolate-foil)" : "bg-(--chocolate-violated)",
      )}
      style={boxStyle}
    />
  );
}
