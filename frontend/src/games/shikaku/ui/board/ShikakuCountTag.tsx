import type { CSSProperties } from "react";

import { COUNT_TAG_SIDE_PX } from "@/games/shikaku/ui/board/board-geometry";
import { cn } from "@/lib/utils";

type ShikakuCountTagProps = {
  count: number;
  role?: "status";
  className?: string;
  style?: CSSProperties;
};

/** 囲んだマスの数の札。 */
export function ShikakuCountTag({
  count,
  role,
  className,
  style,
}: ShikakuCountTagProps) {
  return (
    <span
      role={role}
      className={cn(
        "flex items-center justify-center whitespace-nowrap rounded-sm border-2 border-(--chocolate-draft-edge) bg-(--chocolate-count-tag) font-bold font-sans text-(--chocolate-count-text) text-base tabular-nums leading-none",
        className,
      )}
      style={{ ...style, width: COUNT_TAG_SIDE_PX, height: COUNT_TAG_SIDE_PX }}
    >
      {count}
      <span className="sr-only">マス</span>
    </span>
  );
}
