import type { FleetPuzzleDirection } from "@/games/fleet-puzzle/puzzle/board";
import type { FleetPuzzleShipCellView } from "@/games/fleet-puzzle/puzzle/board-view";
import type { FleetPuzzleReadShape } from "@/games/fleet-puzzle/puzzle/ships";

type FleetPuzzleShipPartProps = {
  ship: FleetPuzzleShipCellView;
  violating?: boolean;
};

const HULL_START = 18;
const HULL_WIDTH = 64;
const DECK_START = 40;
const DECK_WIDTH = 20;

const cornerRadiusByShape = {
  single: HULL_WIDTH / 2,
  left: HULL_WIDTH / 2,
  right: HULL_WIDTH / 2,
  top: HULL_WIDTH / 2,
  bottom: HULL_WIDTH / 2,
  middle: 0,
  undecided: 12,
} as const satisfies Record<FleetPuzzleReadShape, number>;

/** 端の形が分かっていれば、続きのマスがまだ空白でも、船が続く向きへ船体を伸ばす。 */
const extendedSideByShape: Partial<
  Record<FleetPuzzleReadShape, FleetPuzzleDirection>
> = { left: "right", right: "left", top: "down", bottom: "up" };

function getArmRect(side: FleetPuzzleDirection, start: number, width: number) {
  return {
    left: { x: 0, y: start, width: 50, height: width },
    right: { x: 50, y: start, width: 50, height: width },
    up: { x: start, y: 0, width, height: 50 },
    down: { x: start, y: 50, width, height: 50 },
  }[side];
}

/** マスを 100×100 とし、上から見た船の1マス分を描く。 */
export function FleetPuzzleShipPart({
  ship: { shape, connectedSides },
  violating = false,
}: FleetPuzzleShipPartProps) {
  const extendedSide = extendedSideByShape[shape];
  const arms = extendedSide === undefined ? connectedSides : [extendedSide];
  const hull = (
    <>
      <rect
        x={HULL_START}
        y={HULL_START}
        width={HULL_WIDTH}
        height={HULL_WIDTH}
        rx={cornerRadiusByShape[shape]}
      />
      {arms.map((side) => (
        <rect key={side} {...getArmRect(side, HULL_START, HULL_WIDTH)} />
      ))}
    </>
  );
  return (
    <g>
      <g className="fill-(--sea-hull)">{hull}</g>
      {violating && (
        // 違反の船が今置かれたばかりで描き始めから違反でも待てるよう、色の遷移ではなく、重ねた船体の表れる動きで待つ。
        <g
          data-violation-mark=""
          className="animate-in fill-(--sea-alert) fill-mode-backwards fade-in-0 delay-[240ms] duration-0"
        >
          {hull}
        </g>
      )}
      <g className="fill-(--sea-deck)">
        <rect
          x={DECK_START}
          y={DECK_START}
          width={DECK_WIDTH}
          height={DECK_WIDTH}
          rx={shape === "middle" ? 0 : DECK_WIDTH / 2}
        />
        {arms.map((side) => (
          <rect key={side} {...getArmRect(side, DECK_START, DECK_WIDTH)} />
        ))}
      </g>
    </g>
  );
}
