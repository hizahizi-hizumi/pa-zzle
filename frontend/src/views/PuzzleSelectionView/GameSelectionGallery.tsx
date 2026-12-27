import { useId } from "react";
import { Link } from "react-router";
import type { GameHomePath } from "@/app/game-integration/game-catalog-entry";
import { SettingsLink } from "@/app/navigation/SettingsLink";
import type { GamePictogramSource } from "@/components/GamePictogram";
import type { DifficultyLevel } from "@/games/difficulty";
import type { Path } from "@/router";
import { GameSelectionCarousel } from "@/views/PuzzleSelectionView/GameSelectionGallery/GameSelectionCarousel";
import type { GameSelectionSheetPreview } from "@/views/PuzzleSelectionView/GameSelectionGallery/game-selection-sheet-preview";
import "@/views/PuzzleSelectionView/GameSelectionGallery.css";

export type GameSelectionContinuation = {
  difficulty: DifficultyLevel;
  attemptedCount: number;
};

type GameSelectionGalleryProps = {
  games: readonly {
    name: string;
    pictogram: GamePictogramSource;
    sheetPreview?: GameSelectionSheetPreview;
    to: GameHomePath;
    isUnreleased: boolean;
  }[];
  recordsTo: Path;
  selectedIndex: number;
  continuation: GameSelectionContinuation | null;
  onSelect: (index: number) => void;
};

export function GameSelectionGallery({
  games,
  recordsTo,
  selectedIndex,
  continuation,
  onSelect,
}: GameSelectionGalleryProps) {
  const continuationId = useId();

  function selectGame(index: number) {
    if (index === selectedIndex || !games[index]) return;
    onSelect(index);
  }

  if (games.length === 0) return null;

  return (
    <section className="game-selection" data-browser-surface="self">
      <header className="game-selection__header">
        <h1 className="sr-only">パズル選択</h1>
        <div className="game-selection__actions">
          <SettingsLink touchTarget="expanded-left" />
          <Link to={recordsTo} className="game-selection__records">
            記録
          </Link>
        </div>
      </header>
      <GameSelectionCarousel
        games={games}
        selectedIndex={selectedIndex}
        continuation={continuation}
        continuationId={continuationId}
        onSelect={selectGame}
      />
    </section>
  );
}
