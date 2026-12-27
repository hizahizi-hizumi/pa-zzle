import { SearchIcon } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";
import type { GameHomePath } from "@/app/game-integration/game-catalog-entry";
import { SettingsLink } from "@/app/navigation/SettingsLink";
import type { GamePictogramSource } from "@/components/GamePictogram";
import { Button } from "@/components/ui/button";
import type { Path } from "@/router";
import { GameSearchForm } from "@/views/PuzzleSelectionView/GameSelectionGallery/GameSearchForm";
import { GameSearchResults } from "@/views/PuzzleSelectionView/GameSelectionGallery/GameSearchResults";
import { GameSelectionCarousel } from "@/views/PuzzleSelectionView/GameSelectionGallery/GameSelectionCarousel";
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

  if (games.length === 0) return null;

  const foundGames =
    searchText === null ? null : searchGames(games, searchText);

  return (
    <section className="game-selection">
      <div
        aria-hidden="true"
        data-browser-surface="self"
        className="pointer-events-none fixed inset-0 -z-10 bg-brand-subtle"
      />
      <h1 className="sr-only">パズル選択</h1>
      {/* 読み上げソフトは、先に置いてある要素の中身が変わったときに読むので、探す前から置く。 */}
      <p role="status" className="sr-only">
        {foundGames !== null && `${foundGames.length}件`}
      </p>
      {searchText === null ? (
        <header className="game-selection__header">
          <div className="game-selection__actions">
            <Link to={recordsTo} className="game-selection__records">
              記録
            </Link>
            <SettingsLink touchTarget="expanded-right" />
          </div>
        </header>
      ) : (
        <GameSearchForm
          text={searchText}
          inputRef={searchInputRef}
          onChange={setSearchText}
          onClose={closeSearch}
        />
      )}
      {foundGames === null ? (
        <GameSelectionCarousel
          games={games}
          selectedIndex={selectedIndex}
          onSelect={selectGame}
        />
      ) : (
        <GameSearchResults games={foundGames} />
      )}
      {searchText === null && (
        <div className="game-selection__search-region">
          <Button
            ref={searchEntryRef}
            type="button"
            variant="field"
            size="field"
            onClick={openSearch}
          >
            <SearchIcon aria-hidden="true" strokeWidth={1.75} />
            パズルを探す
          </Button>
        </div>
      )}
    </section>
  );
}
