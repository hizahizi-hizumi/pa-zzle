import { ClueSign } from "@/games/skyscrapers/ui/board/ClueSign";
import { LotFace } from "@/games/skyscrapers/ui/board/LotFace";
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
  return (
    <div
      aria-hidden="true"
      className="flex items-center gap-1 font-sans"
      style={cityColorStyle}
    >
      {clue && (
        <ClueSign clue={clue.clue} state={clue.state} viewed={clue.viewed} />
      )}
      <div className="flex bg-(--city-street)">
        {lots.map((lot, column) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: 並びの位置そのものが識別になる
          <span key={column} className="block size-12">
            <LotFace size={lots.length} lot={lot} />
          </span>
        ))}
      </div>
    </div>
  );
}
