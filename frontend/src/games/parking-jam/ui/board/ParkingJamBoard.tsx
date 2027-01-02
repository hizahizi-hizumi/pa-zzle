import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useLayoutEffect,
  useRef,
} from "react";
import { PLAY_LIFTED_SHADOW } from "@/components/play-part-styles";
import { PARKING_JAM_DISPLAY_NAME } from "@/games/parking-jam/display-name";

import type { ParkingJamOperation } from "@/games/parking-jam/play/use-parking-jam-play";
import type {
  ParkingJamBoard as ParkingJamBoardDefinition,
  ParkingJamDirection,
  ParkingJamState,
  ParkingJamVehicle,
  ParkingJamVehicleId,
} from "@/games/parking-jam/puzzle/board";
import { ParkingJamBlockerMark } from "@/games/parking-jam/ui/board/ParkingJamBoard/ParkingJamBlockerMark";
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
import { useVehicleTouchLock } from "@/games/parking-jam/ui/board/use-vehicle-touch-lock";
import {
  animateClearVanish,
  CLEAR_HOLD_MS,
  REDUCED_MOTION_CLEAR_HOLD_MS,
} from "@/games/play-motion";
import {
  measureSvgUnitsPerScreenPx,
  playAnimations,
  playRefusalNudge,
  prefersReducedMotion,
} from "@/lib/motion";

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
  /** 盤の外の操作。最後の車が出たら、床の印と一緒に消す。 */
  controlsRef?: RefObject<HTMLElement | null>;
  departures?: readonly ParkingJamDeparture[];
  frame?: ParkingJamBoardFrame;
  /** 送る画面の例では、車と矢印以外からスクロールできるようにする。 */
  touchLock?: "board" | "vehicles";
};

export type ParkingJamDeparture = {
  vehicleId: ParkingJamVehicleId;
  delayMs: number;
};

const SWIPE_THRESHOLD = 18;

const directionVectors = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
} as const satisfies Record<ParkingJamDirection, { x: number; y: number }>;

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
  controlsRef,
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
  const boardRef = useRef<SVGSVGElement>(null);
  useVehicleTouchLock(boardRef, touchLock === "vehicles");

  const blockedCarRef = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    if (operation?.type !== "blocked") {
      return;
    }
    const car = blockedCarRef.current;
    playRefusalNudge(car, {
      toward: directionVectors[operation.direction],
      unitsPerScreenPx: measureSvgUnitsPerScreenPx(car),
    });
  }, [operation]);

  useLayoutEffect(() => {
    if (!clearing) {
      return;
    }

    return playAnimations({
      animate() {
        return [
          boardRef.current?.querySelector("[data-lot-marks]"),
          controlsRef?.current,
        ].flatMap((element) => animateClearVanish(element));
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onClearAnimationComplete,
    });
  }, [clearing, controlsRef, onClearAnimationComplete]);

  const lastDepartureMs = departures.at(-1)?.delayMs;
  useLayoutEffect(() => {
    if (lastDepartureMs === undefined || prefersReducedMotion()) {
      return;
    }
    const animations = animateClearVanish(
      boardRef.current?.querySelector("[data-lot-marks]"),
      lastDepartureMs,
    );
    return () => {
      for (const animation of animations) {
        animation.cancel();
      }
    };
  }, [lastDepartureMs]);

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
        {
          "--parking-jam-lifted-shadow": PLAY_LIFTED_SHADOW,
        } as CSSProperties
      }
    >
      <ParkingJamLot
        board={board}
        frame={frame}
        cleared={remaining.size === 0 && departures.length === 0}
      />
      {board.vehicles.map((vehicle) => {
        if (!remaining.has(vehicle.id)) return null;
        const selected = selectedVehicleId === vehicle.id;
        const blocked =
          operation?.type === "blocked" && operation.vehicleId === vehicle.id;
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
            <g ref={blocked ? blockedCarRef : undefined}>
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
      {departures.map(({ vehicleId, delayMs }) => {
        const vehicle = board.vehicles.find(({ id }) => id === vehicleId);
        return vehicle && !remaining.has(vehicleId) ? (
          <g
            key={vehicleId}
            role="img"
            aria-label={getVehicleLabel(vehicle)}
            className="parking-jam-car--departing"
            style={{ animationDelay: `${delayMs}ms` }}
          >
            <ParkingJamCar vehicle={vehicle} pixelLength={pixelLength} />
          </g>
        ) : null;
      })}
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
