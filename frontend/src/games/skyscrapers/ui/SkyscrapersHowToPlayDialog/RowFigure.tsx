import { SkyscraperModel } from "@/games/skyscrapers/ui/board/SkyscraperModel";
import { cityColorStyle } from "@/games/skyscrapers/ui/city-colors";
import {
  createRowExampleLots,
  type SkyscrapersRowExample,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";

type RowFigureProps = {
  example: SkyscrapersRowExample;
};

export function RowFigure({ example }: RowFigureProps) {
  const lots = createRowExampleLots(example);
  return (
    <div
      aria-hidden="true"
      className="flex items-center gap-2 font-sans"
      style={cityColorStyle}
    >
      {example.clue !== null && (
        <span className="flex size-7 items-center justify-center rounded-full bg-(--city-viewed-sign) font-bold text-(--city-sign-ink) tabular-nums leading-none">
          {example.clue}
        </span>
      )}
      <div className="flex bg-(--city-street) p-0.5">
        {lots.map((lot, column) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: 並びの位置そのものが識別になる
            key={column}
            className="relative m-0.5 block size-12 bg-(--city-lot)"
          >
            {lot.height !== null && (
              <SkyscraperModel
                size={lots.length}
                height={lot.height}
                light={lot.seen ? "seen" : null}
                duplicated={lot.duplicated}
              />
            )}
          </span>
        ))}
      </div>
    </div>
  );
}
