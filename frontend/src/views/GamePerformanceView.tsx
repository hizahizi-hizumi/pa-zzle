import { useState } from "react";
import { useSearchParams } from "react-router";
import { findGameCatalogEntry } from "@/app/game-integration/game-catalog";
import { toZukanGameSource } from "@/app/game-integration/game-catalog-entry";
import { ReturnableScreen } from "@/app/shell/ReturnableScreen";
import { usePlayRecords } from "@/features/records/hooks/use-play-records";
import { readPlayAttemptsSnapshot } from "@/features/records/read-play-history";
import { PlayRecordsPerformance } from "@/features/records/ui/PlayRecordsPerformance";
import { deriveGameZukan } from "@/features/zukan/zukan-collection";
import { findZukanOpenSection } from "@/features/zukan/zukan-open-sheet";
import { getDifficultyLabel, parseDifficultyLevel } from "@/games/difficulty";
import { useParams } from "@/router";
import { NotFoundView } from "@/views/NotFoundView";

export function GamePerformanceView() {
  const { game: gameId } = useParams("/puzzles/:game/performance");
  const [searchParams] = useSearchParams();
  const { records } = usePlayRecords();
  const game = findGameCatalogEntry(gameId);
  // 見ている間にほかの端末の履歴が届いても、開いているレベルを変えない。
  const [openedZukan] = useState(() =>
    game
      ? deriveGameZukan(
          toZukanGameSource(game),
          records,
          readPlayAttemptsSnapshot(),
        )
      : null,
  );
  const openSection =
    openedZukan &&
    findZukanOpenSection(
      openedZukan,
      parseDifficultyLevel(searchParams.get("level") ?? undefined),
    );

  if (!game || !openSection) return <NotFoundView />;
  const { difficulty } = openSection;
  return (
    <ReturnableScreen
      title="成績"
      titleSubject={`${game.name} ${getDifficultyLabel(difficulty)}`}
      directOpenBackTo={{
        pathname: game.homePath,
        search: `?level=${difficulty}`,
      }}
    >
      <PlayRecordsPerformance
        records={records}
        display={game.playRecordDisplay}
        comparisonKey={difficulty}
      />
    </ReturnableScreen>
  );
}
