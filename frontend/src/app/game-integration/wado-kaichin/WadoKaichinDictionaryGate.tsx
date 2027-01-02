import type { ReactNode } from "react";
import { PlayDataGate } from "@/app/game-integration/PlayDataGate";
import { wadoKaichinCatalogEntry } from "@/app/game-integration/wado-kaichin/wado-kaichin-catalog-entry";
import { wadoKaichinDictionaryFile } from "@/games/wado-kaichin/problem/dictionary-file";

type WadoKaichinDictionaryGateProps = { children: ReactNode };

export function WadoKaichinDictionaryGate({
  children,
}: WadoKaichinDictionaryGateProps) {
  return (
    <PlayDataGate
      game={wadoKaichinCatalogEntry}
      data={wadoKaichinDictionaryFile}
    >
      {children}
    </PlayDataGate>
  );
}
