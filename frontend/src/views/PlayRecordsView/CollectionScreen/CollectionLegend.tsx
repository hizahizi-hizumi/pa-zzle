import { getGameResultStyle } from "@/components/game-result-style";
import { ZukanPieceSwatch } from "@/features/zukan/ui/ZukanPieceSwatch";
import {
  type GameResultLevel,
  gameResultLevelsDescending,
} from "@/games/result";

type CollectionLegendProps = {
  counts: Readonly<Record<GameResultLevel, number>>;
};

export function CollectionLegend({ counts }: CollectionLegendProps) {
  return (
    <div
      className="mt-4 grid grid-cols-4 gap-2"
      aria-label="最高評価ごとの問題数"
    >
      {gameResultLevelsDescending.map((level) => (
        <div key={level} className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`size-4 shrink-0 ${getGameResultStyle(level).fillColorClassName}`}
            >
              <ZukanPieceSwatch status={level} />
            </span>
            <span className="font-semibold tabular-nums sm:text-lg">
              {counts[level].toLocaleString("ja-JP")}
            </span>
          </div>
          <span className="text-meta text-muted-foreground">{level}</span>
        </div>
      ))}
    </div>
  );
}
