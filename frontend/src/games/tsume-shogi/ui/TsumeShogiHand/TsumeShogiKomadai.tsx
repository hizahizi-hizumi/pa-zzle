import type { ReactNode } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { cn } from "@/lib/utils";

type TsumeShogiKomadaiProps = {
  empty: boolean;
  leadingAction?: ReactNode;
  status?: ReactNode;
  children: ReactNode;
};

export function TsumeShogiKomadai({
  empty,
  leadingAction,
  status,
  children,
}: TsumeShogiKomadaiProps) {
  return (
    <div className="flex size-full items-center gap-play-groups pt-(--komadai-gap) [--hand-piece-size:var(--hand-piece-height,2.4375rem)]">
      {leadingAction && (
        <div className="flex shrink-0 items-center">{leadingAction}</div>
      )}
      {status && <div className="shrink-0">{status}</div>}
      <div
        className={cn(
          "ml-auto flex h-full w-[44.9%] shrink-0",
          !empty && playPartStyles.slot,
        )}
      >
        {children}
      </div>
    </div>
  );
}
