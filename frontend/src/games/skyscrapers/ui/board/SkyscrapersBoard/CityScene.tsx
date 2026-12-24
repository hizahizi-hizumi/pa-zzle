import { Fragment, useId } from "react";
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

const LOT_INSET = 5;
const LOT_EXTENT = LOT_UNITS - LOT_INSET * 2;
const BASE_OVERHANG = 3;
const BASE_THICKNESS = 5;
const TREE_RADIUS = 5.5;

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

const lampDirections = {
  left: { x1: 0, y1: 0, x2: 1, y2: 0 },
  right: { x1: 1, y1: 0, x2: 0, y2: 0 },
  top: { x1: 0, y1: 0, x2: 0, y2: 1 },
  bottom: { x1: 0, y1: 1, x2: 0, y2: 0 },
} as const satisfies Record<SkyscrapersViewpoint["side"], object>;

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
  const lampId = useId();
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

  /** 陰が続くよう、見る向きには道の上まで塗る。 */
  const hiddenLotShape =
    viewpoint?.side === "left" || viewpoint?.side === "right"
      ? { x: 0, y: LOT_INSET, width: LOT_UNITS, height: LOT_EXTENT }
      : { x: LOT_INSET, y: 0, width: LOT_EXTENT, height: LOT_UNITS };

  function renderLot(cellIndex: number) {
    const { row, column } = getPosition(cellIndex);
    const onSelectedLine =
      !completed && (selected?.row === row || selected?.column === column);
    return (
      <rect
        key={`${row}:${column}`}
        data-lot={cellIndex}
        x={column * LOT_UNITS + LOT_INSET}
        y={row * LOT_UNITS + LOT_INSET}
        width={LOT_EXTENT}
        height={LOT_EXTENT}
        fill={
          onSelectedLine
            ? "var(--city-lot-on-selected-line)"
            : "var(--city-lot)"
        }
      />
    );
  }

  function renderLamp({ side, index }: SkyscrapersViewpoint) {
    const alongRow = side === "left" || side === "right";
    return (
      <>
        <linearGradient id={lampId} {...lampDirections[side]}>
          <stop offset="0" stopColor="var(--city-lamp)" stopOpacity={0.95} />
          <stop offset="1" stopColor="var(--city-lamp)" stopOpacity={0.3} />
        </linearGradient>
        <rect
          data-sight-lamp=""
          className="[transform-box:fill-box]"
          x={alongRow ? 0 : index * LOT_UNITS + LOT_INSET}
          y={alongRow ? index * LOT_UNITS + LOT_INSET : 0}
          width={alongRow ? width : LOT_EXTENT}
          height={alongRow ? LOT_EXTENT : height}
          fill={`url(#${lampId})`}
        />
      </>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} ${height}`}
      className="absolute inset-0 size-full overflow-visible"
    >
      <rect
        x={-BASE_OVERHANG}
        y={-BASE_OVERHANG}
        width={width + BASE_OVERHANG * 2}
        height={height + BASE_OVERHANG * 2 + BASE_THICKNESS}
        fill="var(--city-base-edge)"
      />
      <rect
        x={-BASE_OVERHANG}
        y={-BASE_OVERHANG}
        width={width + BASE_OVERHANG * 2}
        height={height + BASE_OVERHANG * 2}
        fill="var(--city-street)"
      />
      <path
        stroke="var(--city-street-line)"
        strokeWidth={2.4}
        strokeDasharray="8 8"
        d={[
          ...columnStreets.map((x) => `M${x} 0V${height}`),
          ...rowStreets.map((y) => `M0 ${y}H${width}`),
        ].join("")}
      />
      {lots.map((_, cellIndex) => renderLot(cellIndex))}
      {rowStreets.flatMap((y) =>
        columnStreets.map((x) => (
          <g key={`${x}:${y}`}>
            <circle
              cx={x + 1.2}
              cy={y + 1.2}
              r={TREE_RADIUS}
              fill="var(--city-tree-shade)"
            />
            <circle cx={x} cy={y} r={TREE_RADIUS - 1} fill="var(--city-tree)" />
          </g>
        )),
      )}
      {viewpoint !== null && !completed && (
        <Fragment key={viewpointKey}>{renderLamp(viewpoint)}</Fragment>
      )}
      {sightedBuildings.map(
        ({ lot, cellIndex, distance }) =>
          !lot.visibleFromViewpoint && (
            <rect
              key={`${viewpointKey}:${cellIndex}`}
              data-sight-shade=""
              data-sight-distance={distance}
              transform={getLotTransform(cellIndex)}
              {...hiddenLotShape}
              fill="var(--city-hidden-lot)"
            />
          ),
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
      {selected !== null && (
        <rect
          x={selected.column * LOT_UNITS + LOT_INSET}
          y={selected.row * LOT_UNITS + LOT_INSET}
          width={LOT_EXTENT}
          height={LOT_EXTENT}
          fill="none"
          stroke="var(--city-selection)"
          strokeWidth={3}
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}
