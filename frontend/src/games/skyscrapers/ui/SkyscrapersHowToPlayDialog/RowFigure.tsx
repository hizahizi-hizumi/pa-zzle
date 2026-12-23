import type { CSSProperties } from "react";
import { CityScene } from "@/games/skyscrapers/ui/board/CityScene";
import { ClueSign } from "@/games/skyscrapers/ui/board/ClueSign";
import { cityColorStyle } from "@/games/skyscrapers/ui/city-colors";
import {
  createRowExample,
  type SkyscrapersRowExample,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";

type RowFigureProps = {
  example: SkyscrapersRowExample;
};

export function RowFigure({ example }: RowFigureProps) {
  const { lots, clue } = createRowExample(example);
  const { length } = lots;
  return (
    <div
      aria-hidden="true"
      className="flex items-center gap-1 font-sans"
      style={cityColorStyle}
    >
      {clue && (
        <ClueSign
          side="left"
          clue={clue.clue}
          state={clue.state}
          viewed={clue.viewed}
        />
      )}
      <div
        className="relative h-12 w-(--row-figure-width)"
        style={
          { "--row-figure-width": `calc(${length} * 3rem)` } as CSSProperties
        }
      >
        <CityScene
          size={length}
          rowCount={1}
          columnCount={length}
          lots={lots}
          viewpoint={clue?.viewpoint}
        />
      </div>
    </div>
  );
}
