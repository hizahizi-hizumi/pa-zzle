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
        "flex items-center gap-1 whitespace-nowrap",
        align === undefined ? null : alignClassNames[align],
      )}
    >
      {mark === undefined ? null : (
        <span
          aria-hidden="true"
          className="flex size-4 shrink-0 items-center justify-center"
        >
          {mark}
        </span>
      )}
      {below === undefined ? null : (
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
