import { playPartStyles } from "@/components/play-part-styles";
import type { SkyscrapersViewpoint } from "@/games/skyscrapers/puzzle/board";
import type { SkyscrapersLotView } from "@/games/skyscrapers/session/city-view";
import { BuildingBlock } from "@/games/skyscrapers/ui/board/BuildingBlock";
import { LOT_UNITS } from "@/games/skyscrapers/ui/board/building-geometry";
import { LotMemo } from "@/games/skyscrapers/ui/board/LotMemo";
import { cn } from "@/lib/utils";

/** 選んだマスを囲む線の、`LOT_UNITS` の座標での太さ。 */
const SELECTED_FRAME_WIDTH = 7;

type CityScenePosition = { row: number; column: number };

type CitySceneProps = {
  /** いちばん高いビルの高さ。 */
  size: number;
  rowCount: number;
  columnCount: number;
  lots: readonly SkyscrapersLotView[];
  selectedCellIndex?: number | null;
  viewpoint?: SkyscrapersViewpoint | null;
  /** `viewpoint` から奥へ並ぶマス。 */
  sightline?: readonly number[];
  /** 解き終えた街か。選んだマスと見ている行や列は、明るくした床の下に隠れる。 */
  completed?: boolean;
};

/** 街の絵はすべてこの1枚の SVG に描き、マスと絵の座標を1つにそろえる。 */
export function CityScene({
  size,
  rowCount,
  columnCount,
  lots,
  selectedCellIndex = null,
  viewpoint = null,
  sightline = [],
  completed = false,
}: CitySceneProps) {
  const width = columnCount * LOT_UNITS;
  const height = rowCount * LOT_UNITS;

  function getPosition(cellIndex: number): CityScenePosition {
    return {
      row: Math.floor(cellIndex / columnCount),
      column: cellIndex % columnCount,
    };
  }

  function getLotTransform(cellIndex: number): string {
    const { row, column } = getPosition(cellIndex);
    return `translate(${column * LOT_UNITS} ${row * LOT_UNITS})`;
  }

  const selected =
    selectedCellIndex === null ? null : getPosition(selectedCellIndex);
  const selectedLot =
    selectedCellIndex === null ? null : (lots[selectedCellIndex] ?? null);
  /** 選んだマスに光が届いている間は、面を塗ると見えるビルの数に入らないように見えるので、内側の線で示す。 */
  const selectedLotLit =
    selectedCellIndex !== null &&
    sightline.includes(selectedCellIndex) &&
    (selectedLot?.height === null ||
      selectedLot?.visibleFromViewpoint === true);
  const buildings = lots.flatMap((lot, cellIndex) =>
    lot.height === null ? [] : [{ lot, cellIndex, height: lot.height }],
  );
  const columnLines = Array.from(
    { length: columnCount - 1 },
    (_, index) => (index + 1) * LOT_UNITS,
  );
  const rowLines = Array.from(
    { length: rowCount - 1 },
    (_, index) => (index + 1) * LOT_UNITS,
  );

  function getLotRect({ row, column }: CityScenePosition) {
    return {
      x: column * LOT_UNITS,
      y: row * LOT_UNITS,
      width: LOT_UNITS,
      height: LOT_UNITS,
    };
  }

  function renderLot(cellIndex: number) {
    const position = getPosition(cellIndex);
    const key = `${position.row}:${position.column}`;
    const onSelectedRow = selected?.row === position.row;
    const onSelectedColumn = selected?.column === position.column;
    return onSelectedRow || onSelectedColumn ? (
      <rect
        key={key}
        {...getLotRect(position)}
        className={playPartStyles.relatedFace}
      />
    ) : null;
  }

  function renderLamp({ side, index }: SkyscrapersViewpoint) {
    const alongRow = side === "left" || side === "right";
    return (
      <rect
        x={alongRow ? 0 : index * LOT_UNITS}
        y={alongRow ? index * LOT_UNITS : 0}
        width={alongRow ? width : LOT_UNITS}
        height={alongRow ? LOT_UNITS : height}
        fill="var(--city-lamp)"
      />
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} ${height}`}
      className="absolute inset-0 size-full overflow-visible"
    >
      {lots.map((_, cellIndex) => renderLot(cellIndex))}
      {viewpoint !== null && renderLamp(viewpoint)}
      {buildings.map(
        ({ lot, cellIndex }) =>
          sightline.includes(cellIndex) &&
          !lot.visibleFromViewpoint && (
            <rect
              key={cellIndex}
              transform={getLotTransform(cellIndex)}
              width={LOT_UNITS}
              height={LOT_UNITS}
              fill="var(--city-hidden-lot)"
            />
          ),
      )}
      {selected !== null &&
        (selectedLotLit ? (
          <rect
            x={selected.column * LOT_UNITS + SELECTED_FRAME_WIDTH / 2}
            y={selected.row * LOT_UNITS + SELECTED_FRAME_WIDTH / 2}
            width={LOT_UNITS - SELECTED_FRAME_WIDTH}
            height={LOT_UNITS - SELECTED_FRAME_WIDTH}
            strokeWidth={SELECTED_FRAME_WIDTH}
            className="fill-none stroke-play-selected"
          />
        ) : (
          <rect
            {...getLotRect(selected)}
            className={playPartStyles.selectedFace}
          />
        ))}
      {completed ? (
        <rect
          data-clear="appear"
          width={width}
          height={height}
          fill="var(--city-lamp)"
        />
      ) : (
        // 合った行や列の、見えるビルのマスを明るくする面。明るくしている間だけ見せる。
        buildings.map(({ cellIndex }) => (
          <rect
            key={cellIndex}
            {...getLotRect(getPosition(cellIndex))}
            fill="var(--city-lamp)"
            data-lot-glow={cellIndex}
            opacity={0}
          />
        ))
      )}
      <path
        data-clear="vanish"
        className={cn(
          playPartStyles.rule,
          "group-data-cleared/clear:opacity-0",
        )}
        d={[
          ...columnLines.map((x) => `M${x} 0V${height}`),
          ...rowLines.map((y) => `M0 ${y}H${width}`),
        ].join("")}
      />
      <rect className={playPartStyles.rule} width={width} height={height} />
      {lots.map(({ memo }, cellIndex) =>
        memo.length === 0 ? null : (
          <g
            // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号そのものが識別になる
            key={cellIndex}
            transform={getLotTransform(cellIndex)}
          >
            <LotMemo size={size} memo={memo} />
          </g>
        ),
      )}
      {buildings.map(({ lot, cellIndex, height: buildingHeight }) => {
        const hidden =
          sightline.includes(cellIndex) && !lot.visibleFromViewpoint;
        const building = { size, height: buildingHeight };
        return (
          <g key={cellIndex} transform={getLotTransform(cellIndex)}>
            <BuildingBlock
              {...building}
              light={hidden ? "hidden" : "day"}
              duplicated={lot.duplicated}
            />
            {hidden && completed && (
              // 陰のビルに重ね、解き終えるのと同時に、陰になる前の姿を現す。
              <g data-clear="appear">
                <BuildingBlock {...building} duplicated={lot.duplicated} />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
