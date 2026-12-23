import type { CSSProperties } from "react";

type ShikakuDraftProps = {
  cellCount: number;
  boxStyle: CSSProperties;
};

export function ShikakuDraft({ cellCount, boxStyle }: ShikakuDraftProps) {
  return (
    <span
      className="pointer-events-none absolute border-3 border-(--chocolate-draft)"
      style={boxStyle}
    >
      <span
        role="status"
        className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded-sm bg-(--chocolate-draft) px-2 font-bold text-(--chocolate-foil-clue) text-sm tabular-nums"
      >
        {cellCount}マス
      </span>
    </span>
  );
}
