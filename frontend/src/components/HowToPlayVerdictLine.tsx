import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type HowToPlayVerdictLineProps = {
  mark?: ReactNode;
  children: ReactNode;
  below?: ReactNode;
  align?: "start" | "center" | "end";
};

const alignClassNames = {
  start: "w-full justify-start",
  center: "w-full justify-center",
  end: "w-full justify-end",
} as const;

export function HowToPlayVerdictLine({
  mark,
  children,
  below,
  align,
}: HowToPlayVerdictLineProps) {
  return (
    <span
      className={cn(
        // 同じ場所で入れ替える判定・凡例・起きたことの言葉の頭をそろえる。
        "flex items-center gap-1 whitespace-nowrap",
        align === undefined ? null : alignClassNames[align],
      )}
    >
      {/* null は記号のある行と言葉の頭をそろえるため空の枠を使う。 */}
      {mark === undefined ? null : (
        <span
          aria-hidden="true"
          className="flex size-4 shrink-0 items-center justify-center"
        >
          {mark}
        </span>
      )}
      {below === undefined ? null : (
        // 言葉の頭に幅の無い置き場所を置き、その下に添える物を重ねる。置き場所の後の間は打ち消し、記号と言葉の間を変えない。
        // 理由の出入りで判定行の高さを変えない。
        <span className="relative -mr-1 w-0 self-stretch">
          <span
            aria-hidden="true"
            className="absolute top-full left-0 whitespace-nowrap"
          >
            {below}
          </span>
        </span>
      )}
      {children}
      {below === undefined ? null : <span className="sr-only">・{below}</span>}
    </span>
  );
}
