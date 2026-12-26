import type { CSSProperties, ReactNode } from "react";

import { TutorialCue } from "@/components/TutorialCue";
import {
  getTutorialSpotlightAreaColorStyle,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
  TutorialSpotlight,
} from "@/components/TutorialSpotlight";
import type {
  ParkingJamBoard,
  ParkingJamCell,
  ParkingJamDirection,
  ParkingJamMove,
  ParkingJamVehicleId,
} from "@/games/parking-jam/puzzle/board";
import { parkingJamBoardGeometry } from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import {
  getParkingJamBlockingCurbShape,
  getParkingJamFixedAreaShape,
  getParkingJamVehicleShape,
  PARKING_JAM_SQUARE_CORNERS,
  type ParkingJamShape,
} from "@/games/parking-jam/ui/board/parking-jam-shape";
import { parkingJamGroundDesign } from "@/games/parking-jam/ui/parking-jam-ground-design";

export type ParkingJamTutorialFocusTarget =
  | { kind: "vehicle"; vehicleId: ParkingJamVehicleId }
  | { kind: "fixed-area"; cell: ParkingJamCell }
  | { kind: "curb"; move: ParkingJamMove };

export type ParkingJamTutorialMark = {
  vehicleId: ParkingJamVehicleId;
  swipe: ParkingJamDirection | null;
  recallId: number | null;
};

type ParkingJamTutorialBoardFocusProps = {
  board: ParkingJamBoard;
  spotlights: readonly ParkingJamTutorialFocusTarget[];
  mark: ParkingJamTutorialMark | null;
  children: ReactNode;
};

function getTargetShape(
  board: ParkingJamBoard,
  target: ParkingJamTutorialFocusTarget,
): ParkingJamShape | null {
  switch (target.kind) {
    case "vehicle":
      return getParkingJamVehicleShape(board, "play", target.vehicleId);
    case "fixed-area":
      return getParkingJamFixedAreaShape(board, "play", target.cell);
    case "curb":
      return getParkingJamBlockingCurbShape(board, "play", target.move);
  }
}

function getTargetName(target: ParkingJamTutorialFocusTarget): string {
  switch (target.kind) {
    case "vehicle":
      return `vehicle-${target.vehicleId}`;
    case "fixed-area":
      return `fixed-area-${target.cell.row}-${target.cell.column}`;
    case "curb":
      return `curb-${target.move.direction}`;
  }
}

function listSpotlightPlacements(
  board: ParkingJamBoard,
  targets: readonly ParkingJamTutorialFocusTarget[],
): { key: string; name: string; shape: ParkingJamShape }[] {
  const placements = new Map<
    string,
    { key: string; name: string; shape: ParkingJamShape }
  >();
  for (const target of targets) {
    const shape = getTargetShape(board, target);
    const key = shape && [shape.x, shape.y, shape.width, shape.height].join();
    if (shape && key && !placements.has(key)) {
      placements.set(key, { key, name: getTargetName(target), shape });
    }
  }
  return [...placements.values()];
}

function getPlacementStyle(
  board: ParkingJamBoard,
  { x, y, width, height, radii }: ParkingJamShape,
): CSSProperties {
  const viewBox = parkingJamBoardGeometry.getViewBox(board, "play");
  return {
    left: `${((x - viewBox.x) / viewBox.width) * 100}%`,
    top: `${((y - viewBox.y) / viewBox.height) * 100}%`,
    width: `${(width / viewBox.width) * 100}%`,
    height: `${(height / viewBox.height) * 100}%`,
    // 角丸は盤面の幅に比例させ、覆いが読む値を描いた大きさの角丸と揃える。
    borderRadius: radii
      .map((radius) => `${(radius / viewBox.width) * 100}cqw`)
      .join(" "),
  };
}

/** 覆う間も出口がどこか分かるよう、出口の両端の縁石は覆わない。 */
function getCoveredShape(board: ParkingJamBoard): ParkingJamShape {
  return {
    ...parkingJamBoardGeometry.getLotArea(board, "play"),
    radii: PARKING_JAM_SQUARE_CORNERS,
  };
}

export function ParkingJamTutorialBoardFocus({
  board,
  spotlights,
  mark,
  children,
}: ParkingJamTutorialBoardFocusProps) {
  const viewBox = parkingJamBoardGeometry.getViewBox(board, "play");
  const markShape =
    mark && getParkingJamVehicleShape(board, "play", mark.vehicleId);
  return (
    <div
      className="relative"
      style={{
        aspectRatio: `${viewBox.width} / ${viewBox.height}`,
        // parking-jam-board.css の SVG の幅の上限と揃える。
        width: `min(100cqw, 100cqh * ${viewBox.width / viewBox.height}, 48rem)`,
      }}
    >
      {children}
      {/* SVG の物の位置と角丸を共通の覆いが計測できるよう、HTML 要素に写す。 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 [container-type:inline-size]"
        // 駐車場は地をそのまま見せていて、覆う範囲の要素の祖先からは色を読めないので、地の色で薄めるよう渡す。
        style={getTutorialSpotlightAreaColorStyle(
          parkingJamGroundDesign.groundColor,
        )}
      >
        {spotlights.length > 0 && (
          <span
            {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
            className="absolute"
            style={getPlacementStyle(board, getCoveredShape(board))}
          />
        )}
        {listSpotlightPlacements(board, spotlights).map(
          ({ key, name, shape }) => (
            <span
              key={key}
              data-spotlight-target={name}
              className="absolute"
              style={getPlacementStyle(board, shape)}
            >
              <TutorialSpotlight active className="inset-0 rounded-[inherit]" />
            </span>
          ),
        )}
        {mark && markShape && (
          <span
            data-vehicle-mark={mark.vehicleId}
            className="absolute"
            style={getPlacementStyle(board, markShape)}
          >
            <TutorialCue
              kind="pointer"
              placement="center"
              swipe={mark.swipe ?? undefined}
              recallId={mark.recallId}
            />
          </span>
        )}
      </div>
    </div>
  );
}
