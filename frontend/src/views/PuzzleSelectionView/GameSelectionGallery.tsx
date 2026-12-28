import { SearchIcon } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";
import type { GameHomePath } from "@/app/game-integration/game-catalog-entry";
import { SettingsLink } from "@/app/navigation/SettingsLink";
import { BrandMark } from "@/components/BrandMark";
import type { GamePictogramSource } from "@/components/GamePictogram";
import { Button } from "@/components/ui/button";
import type { Path } from "@/router";
import { GameSearchForm } from "@/views/PuzzleSelectionView/GameSelectionGallery/GameSearchForm";
import { GameSearchResults } from "@/views/PuzzleSelectionView/GameSelectionGallery/GameSearchResults";
import { GameSelectionCarousel } from "@/views/PuzzleSelectionView/GameSelectionGallery/GameSelectionCarousel";
import { GameSelectionWall } from "@/views/PuzzleSelectionView/GameSelectionGallery/GameSelectionWall";
import { searchGames } from "@/views/PuzzleSelectionView/game-search";
import "@/views/PuzzleSelectionView/GameSelectionGallery.css";

type GameSelectionGalleryProps = {
  games: readonly {
    name: string;
    searchWords?: readonly string[];
    pictogram: GamePictogramSource;
    silhouette: string;
    to: GameHomePath;
    isUnreleased: boolean;
  }[];
  recordsTo: Path;
  selectedIndex: number;
  onSelect: (index: number) => void;
};

export function GameSelectionGallery({
  games,
  recordsTo,
  selectedIndex,
  onSelect,
}: GameSelectionGalleryProps) {
  const [searchText, setSearchText] = useState<string | null>(null);
  const [passingIndex, setPassingIndex] = useState<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchEntryRef = useRef<HTMLButtonElement>(null);

  function openSearch() {
    // iOS は、押した操作の中でフォーカスしないとキーボードを出さない。
    flushSync(() => setSearchText(""));
    searchInputRef.current?.focus();
  }

  function closeSearch() {
    flushSync(() => setSearchText(null));
    searchEntryRef.current?.focus();
  }

  function selectGame(index: number) {
    if (index === selectedIndex || !games[index]) return;
    onSelect(index);
  }

  const centeredGame = games[passingIndex ?? selectedIndex] ?? games[0];
  if (centeredGame === undefined) return null;

  const foundGames =
    searchText === null ? null : searchGames(games, searchText);

  return (
    <section className="game-selection">
      <GameSelectionWall
        lineColor={centeredGame.pictogram.groundDesign.lineColor}
      />
      <h1 className="sr-only">パズル選択</h1>
      {/* 読み上げソフトは、先に置いてある要素の中身が変わったときに読むので、探す前から置く。 */}
      <p role="status" className="sr-only">
        {foundGames !== null && `${foundGames.length}件`}
      </p>
      <header className="game-selection__upper-wall">
        {searchText === null ? (
          <BrandMark />
        ) : (
          <GameSearchForm
            text={searchText}
            inputRef={searchInputRef}
            onChange={setSearchText}
            onClose={closeSearch}
          />
        )}
      </header>
      {foundGames === null ? (
        <GameSelectionCarousel
          games={games}
          selectedIndex={selectedIndex}
          onSelect={selectGame}
          onPassingIndexChange={setPassingIndex}
        />
      ) : (
        <GameSearchResults games={foundGames} />
      )}
      {searchText === null && (
        <div className="game-selection__actions">
          <Button
            ref={searchEntryRef}
            type="button"
            variant="bare-prominent"
            size="icon"
            touchTarget="expanded"
            aria-label="パズルを探す"
            title="パズルを探す"
            onClick={openSearch}
          >
            <SearchIcon className="size-4.5" aria-hidden="true" />
          </Button>
          <Button asChild variant="bare" size="compact" touchTarget="expanded">
            <Link to={recordsTo}>記録</Link>
          </Button>
          <SettingsLink />
        </div>
      )}
    </section>
  );
}
