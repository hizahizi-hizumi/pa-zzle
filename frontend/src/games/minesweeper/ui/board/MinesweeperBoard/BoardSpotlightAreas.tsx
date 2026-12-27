import {
  getTutorialSpotlightAreaColorStyle,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
} from "@/components/TutorialSpotlight";
import type { MinesweeperVisibleCell } from "@/games/minesweeper/session/session";
import {
  MINESWEEPER_OPENED_WASH_COLOR,
  MINESWEEPER_TURF_WASH_COLOR,
} from "@/games/minesweeper/ui/board/minesweeper-tone";

type BoardSpotlightAreasProps = {
  rows: number;
  columns: number;
  cells: readonly MinesweeperVisibleCell[];
};

/** 大きさを丸めたときに隣のマスとの間があかないよう、重ねる幅。 */
const AREA_OVERLAP = "0.5px";

/**
 * チュートリアルの覆いを、マスごとに塗る色を分けて掛ける。1つの色で覆うと、伏せたマスは覆っても明るさが変わらず、抜いたマスと見分けられないため。
 */
export function BoardSpotlightAreas({
  rows,
  columns,
  cells,
}: BoardSpotlightAreasProps) {
  return cells.map(({ state }, cellIndex) => {
    const row = Math.floor(cellIndex / columns);
    const column = cellIndex % columns;
    const bottom = row === rows - 1;
    const right = column === columns - 1;
    const width = 100 / columns;
    const height = 100 / rows;
    return (
      <span
        // biome-ignore lint/suspicious/noArrayIndexKey: マスの場所そのものを指す。
        key={cellIndex}
        aria-hidden="true"
        {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
        className="pointer-events-none absolute"
        style={{
          ...getTutorialSpotlightAreaColorStyle(
            state === "hidden" || state === "flagged"
              ? MINESWEEPER_TURF_WASH_COLOR
              : MINESWEEPER_OPENED_WASH_COLOR,
          ),
          left: `${(column / columns) * 100}%`,
          top: `${(row / rows) * 100}%`,
          width: right ? `${width}%` : `calc(${width}% + ${AREA_OVERLAP})`,
          height: bottom ? `${height}%` : `calc(${height}% + ${AREA_OVERLAP})`,
        }}
      />
    );
  });
}
