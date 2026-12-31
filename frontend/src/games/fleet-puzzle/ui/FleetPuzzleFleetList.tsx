import { type CSSProperties, useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import type { FleetPuzzleFleetView } from "@/games/fleet-puzzle/puzzle/board-view";
import { getHullOutline } from "@/games/fleet-puzzle/ui/board/ship-hull";
import {
  FLEET_LIST_GROUP_GAP,
  FLEET_LIST_GROUP_PADDING,
  FLEET_LIST_SHIP_GAP,
  FLEET_LIST_SHIP_HEIGHT,
  type FleetListLayout,
  type FleetListRows,
  layoutFleetList,
} from "@/games/fleet-puzzle/ui/FleetPuzzleFleetList/fleet-list-layout";
import { seaColorStyle } from "@/games/fleet-puzzle/ui/sea-colors";
import { cn } from "@/lib/utils";

type FleetPuzzleFleetListProps = {
  fleet: readonly FleetPuzzleFleetView[];
  /** 盤面が完成したら、場所を残して消える。 */
  completed?: boolean;
};

const MAXIMUM_CELL_SIZE = "1.25rem";

/** 1段でこの大きさに描けるなら、2段にすれば大きく描けるときも1段に並べる。 */
const SINGLE_ROW_CELL_SIZE = "1rem";

function toLength(cells: number): string {
  return `calc(var(--fleet-list-cell) * ${cells})`;
}

/** 帯に収まる1マスの幅。 */
function getFittingCell({ width, height }: FleetListRows): string {
  return `min(100cqw / ${width}, 100cqh / ${height}, ${MAXIMUM_CELL_SIZE})`;
}

/** CSS の長さは比べて選べないので、1段の大きさが足りないときだけ、2段の大きさの上限を大きく伸ばす。 */
function getListCell({ single, double }: FleetListLayout): string {
  const singleCell = getFittingCell(single);
  return `max(${singleCell}, min(${getFittingCell(double)}, (${SINGLE_ROW_CELL_SIZE} - ${singleCell}) * 9999))`;
}

/** 1段で帯に収まるなら1段の幅、収まらなければ2段の幅。CSS の長さは比べて選べないので、余りの有無を大きく伸ばして切り替える。 */
function getListWidth({ single, double }: FleetListLayout): string {
  const spare = `(100cqw - ${toLength(single.width)} + 0.5px) * 9999`;
  return `calc(${toLength(double.width)} + clamp(0px, ${spare}, ${toLength(single.width - double.width)}))`;
}

function renderShip(length: number, found: boolean) {
  const middle = FLEET_LIST_SHIP_HEIGHT / 2;
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${length} ${FLEET_LIST_SHIP_HEIGHT}`}
      style={{
        width: toLength(length),
        height: toLength(FLEET_LIST_SHIP_HEIGHT),
      }}
    >
      <path
        d={getHullOutline(length)}
        transform={`translate(0.5 ${middle})`}
        className={found ? "fill-play-recess" : "fill-(--sea-ship)"}
      />
      {!found &&
        Array.from({ length: length - 1 }, (_, seam) => (
          <path
            // biome-ignore lint/suspicious/noArrayIndexKey: 船のマスは並びが変わらない。
            key={seam}
            d={`M${seam + 1} 0V${FLEET_LIST_SHIP_HEIGHT}`}
            strokeWidth={0.09}
            className="stroke-play-ground"
          />
        ))}
    </svg>
  );
}

function describeGroup({
  length,
  requiredCount,
  markedCount,
  surplusCount,
  violated,
}: FleetPuzzleFleetView): string {
  return [
    `${length}マスの船 ${requiredCount}隻中${markedCount}隻`,
    surplusCount > 0 ? ` ${surplusCount}隻多い` : "",
    violated ? " 決まりに反している" : "",
  ].join("");
}

/**
 * 1段と2段のうち、船が大きく描けるほうで並べる。1段でも十分に大きければ1段にする。
 * 盤面に見えている船の数だけ、船の形にへこませる。残りの船は、マスの境い目で切って、何マスの船かを見せる。
 * 両端の決まった船が一覧より多い長さには、多い数を添える。
 */
export function FleetPuzzleFleetList({
  fleet,
  completed = false,
}: FleetPuzzleFleetListProps) {
  const layout = layoutFleetList(fleet);
  const recessId = `fleet-found-ship-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <div
      data-clear="vanish"
      className={cn(
        "relative flex h-12 w-full items-center justify-center [container-type:size]",
        completed && "opacity-0",
      )}
      style={seaColorStyle}
    >
      <svg aria-hidden="true" className="absolute size-0">
        <PlayRecessFilter id={recessId} depth="shallow" unitsPerPixel={1} />
      </svg>
      <ul
        aria-label="船の一覧"
        className="flex shrink-0 flex-wrap items-center justify-center"
        style={
          {
            "--fleet-list-cell": getListCell(layout),
            width: getListWidth(layout),
            columnGap: toLength(FLEET_LIST_GROUP_GAP.x),
            rowGap: toLength(FLEET_LIST_GROUP_GAP.y),
          } as CSSProperties
        }
      >
        {fleet.map(function renderGroup(group) {
          const { length, requiredCount, markedCount, surplusCount, violated } =
            group;
          return (
            <li
              key={length}
              aria-label={describeGroup(group)}
              className={cn(
                "relative flex rounded-full",
                violated && "shadow-[0_0_0_1.5px_var(--play-wrong)]",
              )}
              style={{
                gap: toLength(FLEET_LIST_SHIP_GAP),
                padding: `${toLength(FLEET_LIST_GROUP_PADDING.y)} ${toLength(FLEET_LIST_GROUP_PADDING.x)}`,
              }}
            >
              {Array.from({ length: requiredCount }, (_, order) => (
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: 同じ長さの船は入れ替わらない。
                  key={order}
                  className="flex"
                  style={
                    order < markedCount
                      ? { filter: `url(#${recessId})` }
                      : undefined
                  }
                >
                  {renderShip(length, order < markedCount)}
                </span>
              ))}
              {surplusCount > 0 && (
                <span className="absolute -top-1.5 -right-3.5 rounded-full bg-play-wrong px-1 font-bold text-play-touch text-[0.625rem] leading-4 tabular-nums">
                  +{surplusCount}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
