import { createContext, type ReactNode, useContext } from "react";
import type { GamePictogramSource } from "@/components/GamePictogram";

export type GameCatalogOption = {
  id: string;
  name: string;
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
