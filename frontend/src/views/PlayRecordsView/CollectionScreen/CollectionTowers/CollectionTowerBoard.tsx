import { useMemo } from "react";
import type { CollectionGame } from "@/features/collection/collection";
import { ZukanPieceBoard } from "@/features/zukan/ui/ZukanPieceBoard";
import { getCollectionTowerTiles } from "@/views/PlayRecordsView/CollectionScreen/CollectionTowers/tower-tiles";

type CollectionTowerBoardProps = {
  game: CollectionGame;
  maxCount: number;
};

const COLUMN_COUNT = 3;
const ROW_COUNT = 10;

export function CollectionTowerBoard({
  game,
  maxCount,
}: CollectionTowerBoardProps) {
  const statuses = useMemo(
    () =>
      getCollectionTowerTiles(game, maxCount, COLUMN_COUNT * ROW_COUNT).map(
        ({ level }) => level ?? "untouched",
      ),
    [game, maxCount],
  );
  return <ZukanPieceBoard statuses={statuses} columnCount={COLUMN_COUNT} />;
}
