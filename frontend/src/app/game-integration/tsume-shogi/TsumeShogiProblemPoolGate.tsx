import type { ReactNode } from "react";
import { PlayDataGate } from "@/app/game-integration/PlayDataGate";
import { tsumeShogiCatalogEntry } from "@/app/game-integration/tsume-shogi/tsume-shogi-catalog-entry";
import { tsumeShogiProblemPoolFile } from "@/games/tsume-shogi/problem/problem-pool";

type TsumeShogiProblemPoolGateProps = { children: ReactNode };

export function TsumeShogiProblemPoolGate({
  children,
}: TsumeShogiProblemPoolGateProps) {
  return (
    <PlayDataGate
      game={tsumeShogiCatalogEntry}
      data={tsumeShogiProblemPoolFile}
    >
      {children}
    </PlayDataGate>
  );
}
