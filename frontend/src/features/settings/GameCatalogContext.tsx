import { createContext, type ReactNode, useContext } from "react";
import type { GamePictogramSource } from "@/components/GamePictogram";

export type GameCatalogOption = {
  id: string;
  name: string;
  /** 名前を2行に折るときの切れ目。ブラウザの語の分割では切れない名前だけに付ける。 */
  nameWords?: readonly string[];
  pictogram?: GamePictogramSource;
};

const GameCatalogContext = createContext<readonly GameCatalogOption[]>([]);

type GameCatalogProviderProps = {
  games: readonly GameCatalogOption[];
  children: ReactNode;
};

export function GameCatalogProvider({
  games,
  children,
}: GameCatalogProviderProps) {
  return (
    <GameCatalogContext.Provider value={games}>
      {children}
    </GameCatalogContext.Provider>
  );
}

export function useGameCatalog(): readonly GameCatalogOption[] {
  return useContext(GameCatalogContext);
}
