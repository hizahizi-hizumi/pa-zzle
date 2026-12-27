import { PlaySelectedRect } from "@/components/PlaySelectedRect";
import { playPartStyles } from "@/components/play-part-styles";
import {
  getSkyscrapersViewpointKey,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import type { SkyscrapersLotView } from "@/games/skyscrapers/session/city-view";
import {
  BuildingBlock,
  type BuildingLight,
} from "@/games/skyscrapers/ui/board/BuildingBlock";
import {
  formatPoints,
  getBuildingGeometry,
  LOT_UNITS,
  toLotUnits,
} from "@/games/skyscrapers/ui/board/building-geometry";
import { LotMemo } from "@/games/skyscrapers/ui/board/LotMemo";

type CityScenePosition = { row: number; column: number };

export type DemolishedBuilding = { cellIndex: number; height: number };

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
  /** 取り払う動きのためだけに置き、動いていない間は見せない。 */
  demolished?: DemolishedBuilding | null;
  completed?: boolean;
};

const TREE_RADIUS = 5.5;
const TREE_TOP_RATIO = 0.82;

function getLight(
  lot: SkyscrapersLotView,
  onSightline: boolean,
  completed: boolean,
): BuildingLight {
  if (completed) {
    return "completed";
  }
  if (!onSightline) {
    return "day";
  }
  return lot.visibleFromViewpoint ? "visible" : "hidden";
}

/** 街の絵はすべてこの1枚の SVG に描き、マスと絵の座標を1つにそろえる。 */
export function CityScene({
  size,
  rowCount,
  columnCount,
  lots,
  selectedCellIndex = null,
  viewpoint = null,
  sightline = [],
  demolished = null,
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
    selectedCellIndex === null || completed
      ? null
      : getPosition(selectedCellIndex);
  const buildings = lots.flatMap((lot, cellIndex) =>
    lot.height === null ? [] : [{ lot, cellIndex, height: lot.height }],
  );
  const sightedBuildings = completed
    ? []
    : buildings.flatMap((building) => {
        const distance = sightline.indexOf(building.cellIndex);
        return distance < 0 ? [] : [{ ...building, distance }];
      });
  /** 見る所を替えたときに、前の動きが残った要素を使い回さない。 */
  const viewpointKey =
    viewpoint === null ? "" : getSkyscrapersViewpointKey(viewpoint);
  const columnStreets = Array.from(
    { length: columnCount - 1 },
    (_, index) => (index + 1) * LOT_UNITS,
  );
  const rowStreets = Array.from(
    { length: rowCount - 1 },
    (_, index) => (index + 1) * LOT_UNITS,
  );

  const selectedDistance =
    selected === null || selectedCellIndex === null
      ? -1
      : sightline.indexOf(selectedCellIndex);

  function isHiddenLot(cellIndex: number): boolean {
    const lot = lots[cellIndex];
    return (
      lot !== undefined && lot.height !== null && !lot.visibleFromViewpoint
    );
  }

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
    if (onSelectedRow && onSelectedColumn) {
      return (
        <PlaySelectedRect
          key={key}
          {...getLotRect(position)}
          unitsPerPixel={toLotUnits(size, 1)}
        />
      );
    }
    return (
      <rect
        key={key}
        {...getLotRect(position)}
        className={
          onSelectedRow || onSelectedColumn
            ? playPartStyles.relatedFace
            : "fill-(--city-lot)"
        }
      />
    );
  }

  function renderLamp({ side, index }: SkyscrapersViewpoint) {
    const alongRow = side === "left" || side === "right";
    return (
      <rect
        key={viewpointKey}
        data-sight-lamp=""
        className="[transform-box:fill-box]"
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
      {/* 合った明かり。動きのためだけに置き、動いていない間は見せない。空き地の色を直に変えると、`color-mix` の色からの途中で Chromium が違う色を出す。 */}
      {buildings.map(({ cellIndex }) => (
        <rect
          key={cellIndex}
          data-lot-glow={cellIndex}
          {...getLotRect(getPosition(cellIndex))}
          fill="var(--city-lamp)"
          opacity={0}
        />
      ))}
      {viewpoint !== null && !completed && renderLamp(viewpoint)}
      {sightedBuildings.map(
        ({ lot, cellIndex, distance }) =>
          !lot.visibleFromViewpoint && (
            <rect
              key={`${viewpointKey}:${cellIndex}`}
              data-sight-shade=""
              data-sight-distance={distance}
              transform={getLotTransform(cellIndex)}
              width={LOT_UNITS}
              height={LOT_UNITS}
              fill="var(--city-hidden-lot)"
            />
          ),
      )}
      {/* 選んだマスは、光や陰を途切れさせないよう、その色のまま濃くする。 */}
      {selectedCellIndex !== null && selectedDistance >= 0 && (
        <rect
          key={`${viewpointKey}:selected:${selectedCellIndex}`}
          data-sight-shade=""
          data-sight-distance={selectedDistance}
          transform={getLotTransform(selectedCellIndex)}
          width={LOT_UNITS}
          height={LOT_UNITS}
          fill={
            isHiddenLot(selectedCellIndex)
              ? "var(--city-selected-hidden-lot)"
              : "var(--city-selected-lamp)"
          }
        />
      )}
      <path
        stroke="var(--city-street-line)"
        strokeWidth={2.6}
        strokeDasharray="8 8"
        d={[
          ...columnStreets.map((x) => `M${x} 0V${height}`),
          ...rowStreets.map((y) => `M0 ${y}H${width}`),
        ].join("")}
      />
      {rowStreets.flatMap((y) =>
        columnStreets.map((x) => (
          <g key={`${x}:${y}`}>
            <circle
              cx={x + 1.2}
              cy={y + 1.2}
              r={TREE_RADIUS}
              fill="var(--city-tree-shade)"
            />
            <circle
              cx={x}
              cy={y}
              r={TREE_RADIUS * TREE_TOP_RATIO}
              fill="var(--city-tree)"
            />
          </g>
        )),
      )}
      {buildings.map(({ cellIndex, height: buildingHeight }) => (
        <polygon
          key={cellIndex}
          data-building-shadow={cellIndex}
          transform={getLotTransform(cellIndex)}
          points={formatPoints(
            getBuildingGeometry(size, buildingHeight).shadow,
          )}
          fill="var(--city-shadow)"
        />
      ))}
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
      {buildings.map(({ lot, cellIndex, height: buildingHeight }) => (
        <g key={cellIndex} transform={getLotTransform(cellIndex)}>
          <g data-building={cellIndex}>
            <BuildingBlock
              size={size}
              height={buildingHeight}
              light={getLight(lot, sightline.includes(cellIndex), completed)}
              duplicated={lot.duplicated}
            />
            {/* 光が届くまでの姿。動きのためだけに置き、動いていない間は見せない。 */}
            {!completed && sightline.includes(cellIndex) && (
              <g
                key={viewpointKey}
                data-sight-unlit=""
                data-sight-distance={sightline.indexOf(cellIndex)}
                opacity={0}
              >
                <BuildingBlock
                  size={size}
                  height={buildingHeight}
                  duplicated={lot.duplicated}
                />
              </g>
            )}
          </g>
        </g>
      ))}
      {demolished !== null && (
        <g transform={getLotTransform(demolished.cellIndex)}>
          <g data-demolished-building opacity={0}>
            <BuildingBlock size={size} height={demolished.height} />
          </g>
        </g>
      )}
    </svg>
  );
}
