import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useId,
  useRef,
} from "react";
import { PLAY_LIFTED_SHADOW } from "@/components/play-part-styles";
import { PARKING_JAM_DISPLAY_NAME } from "@/games/parking-jam/display-name";

import type { ParkingJamOperation } from "@/games/parking-jam/play/use-parking-jam-play";
import type {
  ParkingJamBoard as ParkingJamBoardDefinition,
  ParkingJamDirection,
  ParkingJamMove,
  ParkingJamState,
  ParkingJamVehicle,
  ParkingJamVehicleId,
} from "@/games/parking-jam/puzzle/board";
import { ParkingJamBlockerMark } from "@/games/parking-jam/ui/board/ParkingJamBoard/ParkingJamBlockerMark";
import { ParkingJamClearedFloor } from "@/games/parking-jam/ui/board/ParkingJamBoard/ParkingJamClearedFloor";
import { ParkingJamExitMask } from "@/games/parking-jam/ui/board/ParkingJamBoard/ParkingJamExitMask";
import { ParkingJamCar } from "@/games/parking-jam/ui/board/ParkingJamCar";
import {
  getParkingJamDirectionControls,
  ParkingJamDirectionMark,
} from "@/games/parking-jam/ui/board/ParkingJamDirectionMark";
import { ParkingJamLot } from "@/games/parking-jam/ui/board/ParkingJamLot";
import {
  type ParkingJamBoardFrame,
  parkingJamBoardGeometry,
} from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import { useEarlierExits } from "@/games/parking-jam/ui/board/use-earlier-exits";
import { useVehicleTouchLock } from "@/games/parking-jam/ui/board/use-vehicle-touch-lock";
import { playAnimations } from "@/lib/motion";

import "@/games/parking-jam/ui/board/parking-jam-board.css";

type ParkingJamBoardProps = {
  board: ParkingJamBoardDefinition;
  state: ParkingJamState;
  selectedVehicleId: ParkingJamVehicleId | null;
  operation: ParkingJamOperation | null;
  interactionDisabled: boolean;
  clearing: boolean;
  onSelectVehicle: (vehicleId: ParkingJamVehicleId) => void;
  onMove: (
    vehicleId: ParkingJamVehicleId,
    direction: ParkingJamDirection,
  ) => void;
  onClearAnimationComplete: () => void;
  departures?: readonly ParkingJamDeparture[];
  frame?: ParkingJamBoardFrame;
  /** 送る画面の例では、車と矢印以外からスクロールできるようにする。 */
  touchLock?: "board" | "vehicles";
};

export type ParkingJamDeparture = ParkingJamMove & { delayMs: number };

/** `parking-jam-board.css` の出ていく動き（`pj-exit`）の長さ。 */
export const PARKING_JAM_EXIT_MS = 520;
/** `parking-jam-board.css` の、空になった床を見せる動き（`pj-cleared-floor`）の長さ。 */
export const PARKING_JAM_CLEARED_FLOOR_MS = 420;

/** 空になった床を、結果へ進める前に見せておく時間。 */
const CLEARED_FLOOR_HOLD_MS = 260;
const REDUCED_MOTION_CLEARED_FLOOR_HOLD_MS = 500;

const SWIPE_THRESHOLD = 18;

function getSwipeDirection(
  vehicle: ParkingJamVehicle,
  deltaX: number,
  deltaY: number,
): ParkingJamDirection | null {
  if (vehicle.orientation === "horizontal") {
    if (
      Math.abs(deltaX) < SWIPE_THRESHOLD ||
      Math.abs(deltaX) < Math.abs(deltaY)
    )
      return null;
    return deltaX < 0 ? "left" : "right";
  }
  if (Math.abs(deltaY) < SWIPE_THRESHOLD || Math.abs(deltaY) < Math.abs(deltaX))
    return null;
  return deltaY < 0 ? "up" : "down";
}

function getVehicleLabel(vehicle: ParkingJamVehicle) {
  return `${vehicle.orientation === "horizontal" ? "横向き" : "縦向き"}の車 行${vehicle.row + 1} 列${vehicle.column + 1}`;
}

function getDirectionLabel(direction: ParkingJamDirection): string {
  switch (direction) {
    case "left":
      return "左";
    case "right":
      return "右";
    case "up":
      return "上";
    case "down":
      return "下";
  }
}

function getKeyboardDirection(
  vehicle: ParkingJamVehicle,
  key: string,
): ParkingJamDirection | null {
  if (vehicle.orientation === "horizontal") {
    if (key === "ArrowLeft") return "left";
    if (key === "ArrowRight") return "right";
    return null;
  }
  if (key === "ArrowUp") return "up";
  if (key === "ArrowDown") return "down";
  return null;
}

export function ParkingJamBoard({
  board,
  state,
  selectedVehicleId,
  operation,
  interactionDisabled,
  clearing,
  onSelectVehicle,
  onMove,
  onClearAnimationComplete,
  departures = [],
  frame = "play",
  touchLock = "board",
}: ParkingJamBoardProps) {
  const pointerStart = useRef<{
    vehicleId: string;
    x: number;
    y: number;
  } | null>(null);
  const remaining = new Set(state.remainingVehicleIds);
  const viewBox = parkingJamBoardGeometry.getViewBox(board, frame);
  const pixelLength = parkingJamBoardGeometry.getPixelLength(board, frame);
  const selectedVehicle = board.vehicles.find(
    (vehicle) => vehicle.id === selectedVehicleId && remaining.has(vehicle.id),
  );
  const exitMaskId = `parking-jam-exit-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const exitMask = `url(#${exitMaskId})`;
  const { earlierExits, forgetExit } = useEarlierExits(operation);
  const exits = [
    ...[...earlierExits, operation].flatMap((exit) =>
      exit?.type === "exited"
        ? [{ ...exit, operationId: exit.id, delayMs: 0 }]
        : [],
    ),
    ...departures.map((departure) => ({
      ...departure,
      operationId: undefined,
    })),
  ].flatMap(({ vehicleId, ...exit }) => {
    const vehicle = board.vehicles.find(({ id }) => id === vehicleId);
    return vehicle && !remaining.has(vehicleId)
      ? [{ ...exit, vehicle, key: `${vehicleId}-${exit.operationId}` }]
      : [];
  });
  const exitingCarRef = useRef<SVGGElement>(null);
  const clearedFloorRef = useRef<SVGRectElement>(null);
  const boardRef = useRef<SVGSVGElement>(null);
  useVehicleTouchLock(boardRef, touchLock === "vehicles");

  useEffect(() => {
    if (!clearing) {
      return;
    }

    return playAnimations({
      // 出ていく動きは CSS アニメーションなので、要素に付いた Animation を待つ。
      animate: () =>
        [exitingCarRef.current, clearedFloorRef.current].flatMap(
          (element) => element?.getAnimations?.() ?? [],
        ),
      completion: {
        type: "after-animations",
        holdMs: CLEARED_FLOOR_HOLD_MS,
      },
      reducedMotionHoldMs: REDUCED_MOTION_CLEARED_FLOOR_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onClearAnimationComplete,
    });
  }, [clearing, onClearAnimationComplete]);

  function handlePointerDown(
    event: PointerEvent<SVGGElement>,
    vehicle: ParkingJamVehicle,
  ) {
    if (interactionDisabled) return;
    pointerStart.current = {
      vehicleId: vehicle.id,
      x: event.clientX,
      y: event.clientY,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function handlePointerUp(
    event: PointerEvent<SVGGElement>,
    vehicle: ParkingJamVehicle,
  ) {
    const start = pointerStart.current;
    pointerStart.current = null;
    if (!start || start.vehicleId !== vehicle.id || interactionDisabled) return;
    const direction = getSwipeDirection(
      vehicle,
      event.clientX - start.x,
      event.clientY - start.y,
    );
    if (direction) onMove(vehicle.id, direction);
    else onSelectVehicle(vehicle.id);
  }

  function handleKeyDown(
    event: KeyboardEvent<SVGGElement>,
    vehicle: ParkingJamVehicle,
  ) {
    if (interactionDisabled) return;
    const direction = getKeyboardDirection(vehicle, event.key);
    if (direction) {
      event.preventDefault();
      onMove(vehicle.id, direction);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelectVehicle(vehicle.id);
    }
  }

  return (
    <svg
      ref={boardRef}
      role="group"
      aria-label={`${PARKING_JAM_DISPLAY_NAME}盤面`}
      viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
      className={`parking-jam-board${frame === "figure" ? " parking-jam-board--figure" : ""}${touchLock === "vehicles" ? " parking-jam-board--vehicle-touch-lock" : ""}`}
      style={
        { "--parking-jam-lifted-shadow": PLAY_LIFTED_SHADOW } as CSSProperties
      }
    >
      <ParkingJamExitMask id={exitMaskId} board={board} frame={frame} />
      {remaining.size === 0 && (
        <ParkingJamClearedFloor
          board={board}
          delayMs={
            exits.length === 0
              ? null
              : Math.max(...exits.map(({ delayMs }) => delayMs)) +
                PARKING_JAM_EXIT_MS
          }
          ref={clearedFloorRef}
        />
      )}
      <ParkingJamLot board={board} frame={frame} />
      {board.vehicles.map((vehicle) => {
        if (!remaining.has(vehicle.id)) return null;
        const selected = selectedVehicleId === vehicle.id;
        const blocked =
          operation?.type === "blocked" && operation.vehicleId === vehicle.id
            ? operation
            : null;
        return (
          <g
            key={vehicle.id}
            role="button"
            tabIndex={interactionDisabled ? -1 : 0}
            aria-label={getVehicleLabel(vehicle)}
            aria-pressed={selected}
            className={`parking-jam-car${selected ? " parking-jam-car--selected" : ""}`}
            onPointerDown={(event) => handlePointerDown(event, vehicle)}
            onPointerUp={(event) => handlePointerUp(event, vehicle)}
            onKeyDown={(event) => handleKeyDown(event, vehicle)}
          >
            <g
              // 続けて当たるたびに揺らし直す。車のボタンを作り直すとキーボードの選択が外れるので、中身だけを作り直す。
              key={blocked?.id}
              className={
                blocked
                  ? `parking-jam-car--blocked-${blocked.direction}`
                  : undefined
              }
            >
              {touchLock === "vehicles" ? (
                <rect
                  {...parkingJamBoardGeometry.getVehicleBody(
                    vehicle,
                    pixelLength,
                  )}
                  className="parking-jam-car__touch-area"
                />
              ) : null}
              <ParkingJamCar vehicle={vehicle} pixelLength={pixelLength} />
            </g>
          </g>
        );
      })}
      <g mask={exitMask}>
        {exits.map(({ key, vehicle, direction, delayMs, operationId }) => {
          const translation = parkingJamBoardGeometry.getVehicleExitTranslation(
            board,
            vehicle,
            direction,
            pixelLength,
          );
          return (
            <g
              key={key}
              ref={operationId === operation?.id ? exitingCarRef : undefined}
              role="img"
              aria-label={getVehicleLabel(vehicle)}
              className={`parking-jam-car parking-jam-car--exit-${direction}`}
              style={
                {
                  "--parking-jam-exit-x": `${translation.x}px`,
                  "--parking-jam-exit-y": `${translation.y}px`,
                  animationDelay: `${delayMs}ms`,
                } as CSSProperties
              }
              onAnimationEnd={() => {
                if (operationId !== undefined) forgetExit(operationId);
              }}
            >
              <ParkingJamCar vehicle={vehicle} pixelLength={pixelLength} />
            </g>
          );
        })}
      </g>
      {operation?.type === "blocked" ? (
        <ParkingJamBlockerMark
          key={operation.id}
          board={board}
          state={state}
          frame={frame}
          move={operation}
        />
      ) : null}
      {selectedVehicle && !interactionDisabled
        ? getParkingJamDirectionControls(selectedVehicle, pixelLength).map(
            (control) => (
              <g
                key={`direction-${selectedVehicle.id}-${control.direction}`}
                role="button"
                tabIndex={0}
                aria-label={`${getDirectionLabel(control.direction)}へ出庫`}
                className="parking-jam-direction-control"
                onClick={() => onMove(selectedVehicle.id, control.direction)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onMove(selectedVehicle.id, control.direction);
                  }
                }}
              >
                <circle
                  cx={control.cx}
                  cy={control.cy}
                  r="30"
                  className="parking-jam-direction-control__hit"
                />
                <ParkingJamDirectionMark control={control} />
              </g>
            ),
          )
        : null}
    </svg>
  );
}

export const _private = { getSwipeDirection };
