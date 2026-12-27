import type { GameHomePath } from "@/app/game-integration/game-catalog-entry";
import type { GamePictogramSource } from "@/components/GamePictogram";
import { GameSelectionSlide } from "@/views/PuzzleSelectionView/GameSelectionGallery/GameSelectionSlide";

type GameSearchResultsProps = {
  games: readonly {
    name: string;
    pictogram: GamePictogramSource;
    silhouette: string;
    to: GameHomePath;
    isUnreleased: boolean;
  }[];
};

export function GameSearchResults({ games }: GameSearchResultsProps) {
  return (
    <div className="game-selection__carousel-region">
      <div
        role="group"
        aria-label="見つかったパズル"
        className="game-selection__results"
      >
        {games.length === 0 ? (
          <p className="game-selection__no-result">見つかりませんでした</p>
        ) : (
          games.map((game) => (
            <GameSelectionSlide
              key={game.to}
              name={game.name}
              pictogram={game.pictogram}
              silhouette={game.silhouette}
              to={game.to}
              isUnreleased={game.isUnreleased}
              isFocusable
            />
          ))
        )}
      </div>
    </div>
  );
}
