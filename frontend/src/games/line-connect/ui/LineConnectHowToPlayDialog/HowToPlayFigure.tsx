import { HowToPlayExample } from "@/components/HowToPlayExample";
import { listLineConnectLeftoverCells } from "@/games/line-connect/puzzle/rules";
import { LineConnectFigure } from "@/games/line-connect/ui/board/LineConnectFigure";
import {
  howToPlayBoard,
  type LineConnectHowToPlayFigure,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";

type HowToPlayFigureProps = {
  figure: LineConnectHowToPlayFigure;
  caption?: string;
};

export function HowToPlayFigure({
  figure: { lines, heldGrip },
  caption,
}: HowToPlayFigureProps) {
  return (
    <HowToPlayExample
      caption={caption}
      figure={
        <span className="relative block size-[min(38vw,11rem)] shrink-0">
          <LineConnectFigure
            board={howToPlayBoard}
            lines={lines}
            heldGrip={heldGrip}
            leftoverCells={listLineConnectLeftoverCells(howToPlayBoard, lines)}
          />
        </span>
      }
    />
  );
}
