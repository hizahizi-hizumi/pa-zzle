import type { ReactNode } from "react";

type SolitaireUndoBarProps = {
  notice: ReactNode;
  children: ReactNode;
};

export function SolitaireUndoBar({ notice, children }: SolitaireUndoBarProps) {
  return (
    <div className="@container">
      <div className="grid h-12 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 @max-[11.5rem]:h-auto @max-[11.5rem]:grid-cols-1 @max-[11.5rem]:grid-rows-[var(--text-play-context--line-height)_auto] @max-[11.5rem]:justify-items-center">
        <div className="flex justify-end">{notice}</div>
        {children}
      </div>
    </div>
  );
}
