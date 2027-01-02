import type {
  CellSightBands,
  SightAxis,
} from "@/games/light-up/ui/board/camera-sight";
import {
  AFTER_CLEAR_ATTRIBUTE,
  getBeforeClearAttributes,
} from "@/games/light-up/ui/board/clear/before-clear-attribute";
import { SightBands } from "@/games/light-up/ui/board/LightUpBoard/LightUpCell/SightBands";
import {
  arrivingAttributes,
  leavingAttributes,
} from "@/games/light-up/ui/board/play-change-motion";

type LitFloorProps = {
  lit: boolean;
  sights: CellSightBands;
  /** 直前の1手で替わる前の姿。 */
  previous: { id: number; lit: boolean; sights: CellSightBands } | null;
  completed: boolean;
};

const layerClassName = "pointer-events-none absolute inset-0";

const noSights: CellSightBands = { horizontal: null, vertical: null };

function pickSights(
  sights: CellSightBands,
  includes: (axis: SightAxis) => boolean,
): CellSightBands {
  return {
    horizontal: includes("horizontal") ? sights.horizontal : null,
    vertical: includes("vertical") ? sights.vertical : null,
  };
}

function CoveredFloor() {
  return <span className="absolute inset-0 bg-(--blueprint-covered-floor)" />;
}

/** カメラに映った床と、視界の帯。完成した盤では、帯を消したひと続きの床。 */
export function LitFloor({ lit, sights, previous, completed }: LitFloorProps) {
  if (!lit) {
    return previous?.lit === true ? (
      <span
        key={`leaving-${previous.id}`}
        aria-hidden="true"
        {...leavingAttributes}
        className={layerClassName}
      >
        <CoveredFloor />
        <SightBands sights={previous.sights} />
      </span>
    ) : null;
  }

  const appearing = previous?.lit === false;
  const previousSights = previous?.lit === true ? previous.sights : noSights;
  return (
    <span
      aria-hidden="true"
      data-lit-layer=""
      {...(appearing ? arrivingAttributes : {})}
      className={layerClassName}
    >
      <CoveredFloor />
      {completed && (
        <span
          {...{ [AFTER_CLEAR_ATTRIBUTE]: "" }}
          className="absolute inset-0 bg-white"
        />
      )}
      <span
        {...getBeforeClearAttributes(completed)}
        className="absolute inset-0"
      >
        <SightBands
          sights={sights}
          getMotionAttributes={(axis) =>
            previous?.lit === true && previousSights[axis] === null
              ? arrivingAttributes
              : {}
          }
        />
        <SightBands
          key={`leaving-${previous?.id}`}
          sights={pickSights(previousSights, (axis) => sights[axis] === null)}
          getMotionAttributes={() => leavingAttributes}
        />
      </span>
    </span>
  );
}
