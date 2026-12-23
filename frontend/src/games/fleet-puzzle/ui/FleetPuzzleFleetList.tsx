import { type CSSProperties, useRef } from "react";

import type { FleetPuzzleShipDecision } from "@/games/fleet-puzzle/play/use-ship-decision";
import type { FleetPuzzleFleetView } from "@/games/fleet-puzzle/puzzle/board-view";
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
import { useShipDecisionMotion } from "@/games/fleet-puzzle/ui/use-ship-decision-motion";
import { MOTION_EASING } from "@/lib/motion";
import { cn } from "@/lib/utils";

type FleetPuzzleFleetListProps = {
  fleet: readonly FleetPuzzleFleetView[];
  shipDecision?: FleetPuzzleShipDecision | null;
};

const FOUND_SHIP_POP_DURATION_MS = 320;

const foundShipPopKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.22)", offset: 0.35 },
  { transform: "scale(1)" },
];

function animateFoundShips(container: HTMLElement): void {
  for (const ship of container.querySelectorAll('[data-motion="found-ship"]')) {
    ship.animate?.(foundShipPopKeyframes, {
      duration: FOUND_SHIP_POP_DURATION_MS,
      easing: MOTION_EASING.celebrate,
    });
  }
}

const MAXIMUM_CELL_SIZE = "1.25rem";

const DECK_TOP = 0.08;
/** 舳先と艫が細くなり始めるまでの長さ。 */
const TAPER_LENGTH = 0.68;

function toLength(cells: number): string {
  return `calc(var(--fleet-list-cell) * ${cells})`;
}

/** 帯に収まる1マスの幅。 */
function getFittingCell({ width, height }: FleetListRows): string {
  return `min(100cqw / ${width}, 100cqh / ${height}, ${MAXIMUM_CELL_SIZE})`;
}

/** 1段で帯に収まるなら1段の幅、収まらなければ2段の幅。CSS の長さは比べて選べないので、余りの有無を大きく伸ばして切り替える。 */
function getListWidth({ single, double }: FleetListLayout): string {
  const spare = `(100cqw - ${toLength(single.width)} + 0.5px) * 9999`;
  return `calc(${toLength(double.width)} + clamp(0px, ${spare}, ${toLength(single.width - double.width)}))`;
}

function getSilhouettePath(length: number): string {
  const middle = FLEET_LIST_SHIP_HEIGHT / 2;
  const top = DECK_TOP;
  const bottom = FLEET_LIST_SHIP_HEIGHT - DECK_TOP;
  const left = 0.04;
  const right = length - left;
  return [
    `M${left} ${middle}`,
    `C${left + 0.14} 0.3 ${left + 0.36} ${top} ${left + TAPER_LENGTH} ${top}`,
    `H${right - TAPER_LENGTH}`,
    `C${right - 0.36} ${top} ${right - 0.14} 0.3 ${right} ${middle}`,
    `C${right - 0.14} 0.8 ${right - 0.36} ${bottom} ${right - TAPER_LENGTH} ${bottom}`,
    `H${left + TAPER_LENGTH}`,
    `C${left + 0.36} ${bottom} ${left + 0.14} 0.8 ${left} ${middle}Z`,
  ].join("");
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
      <g className={found ? "fill-(--sea-found-ship)" : "fill-(--sea-ink)"}>
        {length === 1 ? (
          <circle cx={0.5} cy={middle} r={0.46} />
        ) : (
          <path d={getSilhouettePath(length)} />
        )}
      </g>
      {found ? (
        <path
          d={`M${length / 2 - 0.21} ${middle + 0.02}l.15 .16 .27-.33`}
          className="fill-none stroke-(--sea-water)"
          strokeWidth={0.14}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        Array.from({ length }, (_, position) => (
          <circle
            // biome-ignore lint/suspicious/noArrayIndexKey: 船のマスは並びが変わらない。
            key={position}
            cx={position + 0.5}
            cy={middle}
            r={0.14}
            className="fill-(--sea-ground)"
          />
        ))
      )}
    </svg>
  );
}

function describeGroup({
  length,
  requiredCount,
  foundCount,
  violated,
}: FleetPuzzleFleetView): string {
  const surplusCount = foundCount - requiredCount;
  return [
    `${length}マスの船 ${requiredCount}隻中${Math.min(foundCount, requiredCount)}隻`,
    surplusCount > 0 ? ` ${surplusCount}隻多い` : "",
    violated ? " 決まりに反している" : "",
  ].join("");
}

/**
 * 1段と2段のうち、船が大きく描けるほうで並べる。
 * まだ見つけていない船はマスの数だけ点を並べて濃く、見つけた船は薄くして印を付ける。
 * 一覧より多く見つけた長さには、多い数を添える。
 */
export function FleetPuzzleFleetList({
  fleet,
  shipDecision = null,
}: FleetPuzzleFleetListProps) {
  const listRef = useRef<HTMLUListElement>(null);
  useShipDecisionMotion(listRef, shipDecision, animateFoundShips);
  const layout = layoutFleetList(fleet);
  return (
    <div className="flex h-12 w-full items-center justify-center [container-type:size]">
      <ul
        ref={listRef}
        aria-label="船の一覧"
        className="flex shrink-0 flex-wrap items-center justify-center"
        style={
          {
            ...seaColorStyle,
            "--fleet-list-cell": `max(${getFittingCell(layout.single)}, ${getFittingCell(layout.double)})`,
            width: getListWidth(layout),
            columnGap: toLength(FLEET_LIST_GROUP_GAP.x),
            rowGap: toLength(FLEET_LIST_GROUP_GAP.y),
          } as CSSProperties
        }
      >
        {fleet.map(function renderGroup(group) {
          const { length, requiredCount, foundCount, violated } = group;
          const decidedCount =
            shipDecision?.ships.filter((ship) => ship.length === length)
              .length ?? 0;
          return (
            <li
              key={length}
              aria-label={describeGroup(group)}
              className={cn(
                "relative flex rounded-full transition-shadow duration-(--duration-normal) motion-reduce:transition-none",
                violated && "shadow-[0_0_0_1.5px_var(--sea-alert)]",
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
                  data-motion={
                    order < foundCount && order >= foundCount - decidedCount
                      ? "found-ship"
                      : undefined
                  }
                  className="flex"
                >
                  {renderShip(length, order < foundCount)}
                </span>
              ))}
              {foundCount > requiredCount && (
                <span className="absolute -top-1.5 -right-2 animate-in fade-in-0 rounded-full duration-(--duration-normal) motion-reduce:animate-none bg-(--sea-alert) px-1 font-bold text-(--sea-alert-ink) text-[0.625rem] leading-4 tabular-nums">
                  +{foundCount - requiredCount}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
