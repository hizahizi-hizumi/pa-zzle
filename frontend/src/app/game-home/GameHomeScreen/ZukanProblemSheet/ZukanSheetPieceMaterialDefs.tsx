import {
  getZukanPieceLightAxis,
  getZukanSheetPieceFaceId,
  listZukanSheetPieceFaceStops,
  listZukanSheetPieceGrooveStops,
  ZUKAN_SHEET_PIECE_GROOVE_ID,
  type ZukanPieceGradientStop,
} from "@/features/zukan/ui/zukan-piece-material";
import { gameResultLevelsAscending } from "@/games/result";

export function ZukanSheetPieceMaterialDefs() {
  const { from, to } = getZukanPieceLightAxis();
  function drawGradient(id: string, stops: readonly ZukanPieceGradientStop[]) {
    return (
      <linearGradient
        key={id}
        id={id}
        gradientUnits="userSpaceOnUse"
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
      >
        {stops.map(({ offset, color }) => (
          <stop key={offset} offset={offset} style={{ stopColor: color }} />
        ))}
      </linearGradient>
    );
  }
  return (
    <defs>
      {gameResultLevelsAscending.map((level) =>
        drawGradient(
          getZukanSheetPieceFaceId(level),
          listZukanSheetPieceFaceStops(`var(--grade-${level})`),
        ),
      )}
      {drawGradient(
        ZUKAN_SHEET_PIECE_GROOVE_ID,
        listZukanSheetPieceGrooveStops("var(--background)"),
      )}
    </defs>
  );
}
