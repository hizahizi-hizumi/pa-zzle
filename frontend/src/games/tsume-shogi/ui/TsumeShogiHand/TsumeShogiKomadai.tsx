import type { ReactNode } from "react";

import { tsumeShogiToneClassNames as tone } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { tsumeShogiWoodTextures } from "@/games/tsume-shogi/ui/wood-texture";
import { cn } from "@/lib/utils";

type TsumeShogiKomadaiProps = {
  leadingAction?: ReactNode;
  layout?: "standard" | "wide";
  children: ReactNode;
};

export function TsumeShogiKomadai({
  leadingAction,
  layout = "standard",
  children,
}: TsumeShogiKomadaiProps) {
  return (
    <div className="flex size-full items-center gap-2 pt-(--komadai-gap)">
      {leadingAction && (
        <div className="flex shrink-0 items-center">{leadingAction}</div>
      )}
      <div
        className={cn(
          "flex h-full items-center gap-2 bg-size-[100%_100%] px-2",
          layout === "standard"
            ? "ml-auto min-w-1/2 max-w-full"
            : "min-w-0 flex-1",
          tone.komadaiSurface,
          tone.komadaiSide,
          tone.komadaiShadow,
        )}
        style={{
          backgroundImage: `linear-gradient(rgb(0 0 0/0.1), rgb(0 0 0/0.1)), url("${tsumeShogiWoodTextures.komadaiTop}")`,
        }}
      >
        {children}
      </div>
    </div>
  );
}
