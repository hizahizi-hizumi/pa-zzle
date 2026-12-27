import type { ReactNode } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { cn } from "@/lib/utils";

type TsumeShogiKomadaiProps = {
  leadingAction?: ReactNode;
  status?: ReactNode;
  children: ReactNode;
};

export function TsumeShogiKomadai({
  leadingAction,
  status,
  children,
}: TsumeShogiKomadaiProps) {
  return (
    <div className="flex size-full items-center gap-play-groups pt-(--komadai-gap)">
      {leadingAction && (
        <div className="flex shrink-0 items-center">{leadingAction}</div>
      )}
      {status && <div className="shrink-0">{status}</div>}
      <div
        className={cn(
          "ml-auto flex h-full w-[44.9%] shrink-0",
          playPartStyles.slot,
        )}
      >
        {children}
      </div>
    </div>
  );
}
